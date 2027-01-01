import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ArrowRight, Clock, MapPin } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { MagneticButton } from '../components/MagneticButton';
import { RoomCard } from '../components/RoomCard';
import { RoomImage } from '../components/RoomImage';
import { SearchBar } from '../components/SearchBar';
import { useSmoothScroll } from '../components/SmoothScroll';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { api, ApiClientError } from '../lib/api';
import type { Room } from '../types/api';

gsap.registerPlugin(ScrollTrigger);

interface ExperienceItem {
  id: string;
  index: string;
  label: string;
  title: string;
  description: string;
  image: string;
  detail: string;
}

const DEFAULT_EXPERIENCE: ExperienceItem = {
  id: 'terrace',
  index: '01',
  label: 'The Pool Terrace',
  title: 'Sunlight across quiet limestone.',
  description:
    'Set slightly above the shoreline, the saltwater lap pool opens straight to the horizon. Shaded linen loungers and calm acoustics keep the terrace unhurried from first light through dusk.',
  image: '/images/exp-terrace.png',
  detail: 'Open daily for resident guests',
};

const EXPERIENCES: readonly ExperienceItem[] = [
  DEFAULT_EXPERIENCE,
  {
    id: 'courtyards',
    index: '02',
    label: 'Quiet Courtyards',
    title: 'Rooms shaped around garden shade.',
    description:
      'Inland wings look onto walled courtyards planted with olive, citrus, and pale stone paths. Deep timber shutters filter afternoon heat while inviting sea air indoors.',
    image: '/images/room-single-courtyard.png',
    detail: 'Natural daylight and acoustic calm',
  },
  {
    id: 'dining',
    index: '03',
    label: 'Evening Table',
    title: 'Coastal produce served simply.',
    description:
      'Slow seasonal plates and chilled coastal pours served by candlelight beside the limestone rocks as twilight settles over the water.',
    image: '/images/exp-dining.png',
    detail: 'Breakfast and evening service',
  },
];

export function HomePage() {
  const { scrollTo, registerHashReady } = useSmoothScroll();
  const prefersReduced = usePrefersReducedMotion();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeExpId, setActiveExpId] = useState<string>(DEFAULT_EXPERIENCE.id);
  const activeExp =
    EXPERIENCES.find((item) => item.id === activeExpId) ?? DEFAULT_EXPERIENCE;

  const [heroStage, setHeroStage] = useState<'pool' | 'lobby' | 'none'>('pool');
  const [heroLoaded, setHeroLoaded] = useState(true);

  // Refs separated cleanly: outer wrapper for parallax, inner wrapper for entrance scale/opacity
  const pageRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroParallaxRef = useRef<HTMLDivElement>(null);
  const heroEntranceRef = useRef<HTMLDivElement>(null);
  const heroTitleWrapRef = useRef<HTMLDivElement>(null);
  const gallerySectionRef = useRef<HTMLElement>(null);
  const galleryViewportRef = useRef<HTMLDivElement>(null);
  const galleryTrackRef = useRef<HTMLDivElement>(null);
  const galleryProgressRef = useRef<HTMLDivElement>(null);
  const gallerySTRef = useRef<ScrollTrigger | null>(null);
  const mobileCarouselRef = useRef<HTMLDivElement>(null);
  const [galleryPinned, setGalleryPinned] = useState(false);
  const loadAbortRef = useRef<AbortController | null>(null);

  const loadRooms = useCallback((silent = false) => {
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    if (!silent) {
      setLoading(true);
      setError(null);
    }
    api
      .getRooms({}, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRooms(res.data);
          registerHashReady();
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted && !silent) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to load residences right now.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && !silent) setLoading(false);
      });
  }, [registerHashReady]);

  useEffect(() => {
    loadRooms();
    return () => {
      loadAbortRef.current?.abort();
    };
  }, [loadRooms]);

  useRealtimeEvents({
    onEvent: () => loadRooms(true),
  });

  // GSAP Hero Entrance, Split Parallax & Chapter Reveals
  useEffect(() => {
    if (prefersReduced) return;
    const page = pageRef.current;
    if (!page) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-grid-line', {
        scaleY: 0,
        transformOrigin: 'top center',
        duration: 1.05,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      if (heroEntranceRef.current) {
        gsap.fromTo(
          heroEntranceRef.current,
          { scale: 1.055 },
          {
            scale: 1,
            duration: 1.15,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }

      gsap.from('.hero-reveal-line', {
        yPercent: 108,
        duration: 1,
        stagger: 0.11,
        delay: 0.14,
        ease: 'power4.out',
        clearProps: 'transform',
      });

      gsap.from('.hero-search-dock', {
        y: 22,
        opacity: 0,
        duration: 0.85,
        delay: 0.36,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      // Outer parallax wrapper shifts safely inside -inset-y-[8%] (never reveals empty ocean bar)
      if (heroSectionRef.current && heroParallaxRef.current) {
        gsap.to(heroParallaxRef.current, {
          yPercent: 7,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (heroSectionRef.current && heroTitleWrapRef.current) {
        gsap.to(heroTitleWrapRef.current, {
          yPercent: 16,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      gsap.from('.chapter-01-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        immediateRender: false,
        scrollTrigger: {
          trigger: '#chapter-01',
          start: 'top 80%',
          once: true,
        },
      });

      gsap.from('.chapter-01-media', {
        y: 20,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        immediateRender: false,
        scrollTrigger: {
          trigger: '#chapter-01',
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('.closing-reveal', {
        y: 24,
        opacity: 0,
        duration: 0.78,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        immediateRender: false,
        scrollTrigger: {
          trigger: '#closing-band',
          start: 'top 84%',
          once: true,
          refreshPriority: -1,
        },
      });
    }, page);

    return () => ctx.revert();
  }, [prefersReduced]);

  // GSAP Desktop Pinned Horizontal Room Gallery (tall desktop viewports >= 1024x820)
  useEffect(() => {
    if (rooms.length === 0) return;
    if (prefersReduced) {
      setGalleryPinned(false);
      gallerySTRef.current = null;
      return;
    }

    const section = gallerySectionRef.current;
    const viewport = galleryViewportRef.current;
    const track = galleryTrackRef.current;
    const progress = galleryProgressRef.current;
    if (!section || !viewport || !track) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 1024px) and (min-height: 820px)', () => {
        const getScrollDistance = () => {
          return Math.max(0, track.scrollWidth - viewport.clientWidth);
        };

        viewport.scrollLeft = 0;

        const setProgressScale = progress ? gsap.quickSetter(progress, 'scaleX') : null;

        const tween = gsap.to(track, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${getScrollDistance()}`,
            pin: true,
            scrub: 0.55,
            invalidateOnRefresh: true,
            anticipatePin: 0,
            refreshPriority: 1,
            onRefresh: (self) => {
              const dist = getScrollDistance();
              if (dist <= 0) {
                self.disable(false);
                setGalleryPinned(false);
              } else {
                self.enable(false);
                setGalleryPinned(true);
              }
            },
            onUpdate: (self) => {
              setProgressScale?.(self.progress);
            },
          },
        });

        gallerySTRef.current = tween.scrollTrigger ?? null;
        setGalleryPinned(getScrollDistance() > 0);

        return () => {
          gallerySTRef.current = null;
          setGalleryPinned(false);
        };
      });
    }, section);

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 200);

    return () => {
      window.clearTimeout(refreshTimer);
      gallerySTRef.current = null;
      setGalleryPinned(false);
      ctx.revert();
    };
  }, [rooms, prefersReduced]);

  const handleGalleryStep = (direction: -1 | 1) => {
    const st = gallerySTRef.current;
    if (st && galleryPinned && window.innerWidth >= 1024) {
      const span = st.end - st.start;
      const step = Math.max(span / Math.max(1, rooms.length - 1), 220);
      const base = Math.max(st.start, window.scrollY);
      const target = Math.max(st.start, Math.min(st.end, base + direction * step));
      scrollTo(target, false);
      return;
    }

    const desktopViewport = galleryViewportRef.current;
    const track = galleryTrackRef.current;
    if (desktopViewport && window.innerWidth >= 1024) {
      const firstCard = track?.firstElementChild as HTMLElement | null;
      const gapPx = track ? parseFloat(window.getComputedStyle(track).columnGap || '0') : 24;
      const stepPx = firstCard
        ? firstCard.getBoundingClientRect().width + gapPx
        : desktopViewport.clientWidth / 3;
      desktopViewport.scrollBy({
        left: direction * Math.round(stepPx),
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
      return;
    }

    if (mobileCarouselRef.current) {
      const amount = Math.round(mobileCarouselRef.current.clientWidth * 0.85);
      mobileCarouselRef.current.scrollBy({
        left: direction * amount,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
  };

  const heroWebp =
    heroStage === 'pool' ? '/images/hero-pool.webp' : '/images/hero-lobby.webp';
  const heroPng =
    heroStage === 'pool' ? '/images/hero-pool.png' : '/images/hero-lobby.png';

  const handleHeroError = () => {
    if (heroStage === 'pool') {
      setHeroLoaded(false);
      setHeroStage('lobby');
    } else {
      setHeroStage('none');
    }
  };

  return (
    <div ref={pageRef}>
      {/* ============================================================
          CINEMATIC FULL-VIEWPORT HERO
         ============================================================ */}
      <section
        ref={heroSectionRef}
        className="relative flex min-h-[min(92svh,760px)] flex-col justify-between bg-ocean lg:min-h-[min(100svh,820px)]"
      >
        {/* Clipped background wrapper keeps hero parallax/scrims bounded while allowing the dock shadow to breathe */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Outer parallax container extends beyond top/bottom so scrubbing never exposes flat ocean */}
          <div
            ref={heroParallaxRef}
            className="absolute inset-x-0 -inset-y-[8%]"
          >
            <div ref={heroEntranceRef} className="h-full w-full">
              {heroStage !== 'none' && (
                <picture className="block h-full w-full">
                  {heroStage === 'pool' && (
                    <source
                      media="(max-width: 768px)"
                      srcSet="/images/hero-pool-mobile.webp"
                      type="image/webp"
                    />
                  )}
                  <source srcSet={heroWebp} type="image/webp" />
                  <img
                    src={heroPng}
                    alt={
                      heroStage === 'pool'
                        ? 'Aurelia Grand coastal infinity pool overlooking calm horizon waters'
                        : 'Aurelia Grand sunlit travertine lobby with sculptural arches'
                    }
                    width={1600}
                    height={1066}
                    loading="eager"
                    decoding="auto"
                    {...({ fetchpriority: 'high' } as Record<string, string>)}
                    onLoad={() => setHeroLoaded(true)}
                    onError={handleHeroError}
                    className={`h-full w-full object-cover object-center transition-opacity duration-500 ${
                      heroLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </picture>
              )}
            </div>
          </div>

          {/* Layered ocean scrims for reliable text contrast across viewports */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ocean-deep/85 via-ocean/40 to-ocean-deep/50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ocean/70 via-ocean/25 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ocean-deep/75 via-ocean-deep/30 to-transparent"
          />

          {/* Swiss Vertical Architectural Grid Lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-2 md:grid-cols-4"
          >
            <div className="hero-grid-line h-full border-r border-white/10" />
            <div className="hero-grid-line hidden h-full border-r border-white/10 md:block" />
            <div className="hero-grid-line hidden h-full border-r border-white/10 md:block" />
            <div className="hero-grid-line h-full" />
          </div>
        </div>

        {/* Exact Navbar Spacer */}
        <div className="h-[72px] shrink-0 lg:h-[84px]" />

        {/* Editorial Headline */}
        <div
          ref={heroTitleWrapRef}
          className="editorial-container relative z-10 pb-8 pt-6 lg:py-10"
        >
          <div className="overflow-hidden">
            <p className="hero-reveal-line text-[11px] font-medium uppercase tracking-[0.3em] text-sand">
              Coastal Sanctuary &middot; Direct Reservations
            </p>
          </div>

          <h1 className="mt-3 font-serif font-light text-porcelain sm:mt-4">
            <span className="block overflow-hidden pb-1">
              <span className="hero-reveal-line block text-[clamp(2.55rem,10.2vw,8.5rem)] uppercase leading-[0.88] tracking-[-0.03em]">
                Aurelia
              </span>
            </span>
            <span className="block overflow-hidden pb-3 sm:pl-[5%]">
              <span className="hero-reveal-line block text-[clamp(1.75rem,5.8vw,5rem)] italic font-light leading-[0.95] tracking-[-0.015em] text-sand">
                Stillness by the Sea
              </span>
            </span>
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/25 pt-4 sm:mt-6 sm:pt-5">
            <p className="max-w-md text-xs leading-relaxed text-porcelain/90 sm:text-sm">
              Limestone architecture, open horizon terraces, and quiet residences reserved
              directly with instant confirmation.
            </p>

            <button
              type="button"
              onClick={() => scrollTo('#chapter-01', false)}
              className="group hidden items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-porcelain transition-colors hover:text-white sm:inline-flex"
            >
              <span>Scroll to explore</span>
              <span className="relative h-7 w-px overflow-hidden bg-white/30">
                <span className="absolute inset-x-0 top-0 h-3.5 bg-porcelain transition-transform duration-500 group-hover:translate-y-3.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Architectural Availability Search Strip straddling hero/ivory boundary 50/50 */}
        <div className="relative z-20 mt-auto">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-px top-1/2 bg-porcelain"
          />
          <div className="editorial-container relative z-10 pb-0">
            <div className="hero-search-dock rounded-[20px] border border-limestone shadow-floating">
              <SearchBar />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 01: ARCHITECTURE & QUIET LIGHT
         ============================================================ */}
      <section
        id="chapter-01"
        className="section-space scroll-mt-[72px] border-b border-limestone bg-porcelain lg:scroll-mt-[84px]"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-8 md:gap-10 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-10 xl:gap-12">
            {/* Uses hero-lobby.png so room-single-courtyard is never duplicated across / */}
            <div>
              <div className="chapter-01-media overflow-hidden rounded-[22px] shadow-card">
                <RoomImage
                  src="/images/hero-lobby.png"
                  alt="Travertine arches and warm daylight in the main arrival hall at Aurelia Grand"
                  aspectClassName="aspect-[4/5] max-h-[520px] w-full"
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-limestone pt-2 text-[11px] uppercase tracking-[0.16em] text-slateink">
                <span>Plate 01</span>
                <span>Arrival Hall Study</span>
              </div>
            </div>

            <div className="space-y-6 lg:space-y-7">
              <div className="chapter-01-reveal">
                <p className="editorial-eyebrow">01 / Architecture &amp; Quiet Light</p>
                <h2 className="mt-3 font-serif text-3xl leading-[1.06] text-ocean sm:text-4xl lg:text-5xl xl:text-[56px]">
                  Spaces built around shadow, limestone, and open water.
                </h2>
              </div>

              <p className="chapter-01-reveal max-w-xl text-sm leading-[1.85] text-slateink sm:text-base">
                Every wing at Aurelia Grand keeps to calm proportions: pale plaster walls,
                brushed bronze hardware, woven linen, and shaded terraces that soften
                afternoon glare. Reservations run directly from live room availability with
                transparent nightly pricing and private reference codes.
              </p>

              <dl className="chapter-01-reveal grid grid-cols-1 gap-6 border-t border-limestone pt-6 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.18em] text-terracotta-text">
                    Design Discipline
                  </dt>
                  <dd className="mt-1 font-serif text-2xl text-ocean">
                    Restrained Materiality
                  </dd>
                  <dd className="mt-1 text-xs leading-relaxed text-slateink">
                    Travertine stone, pale oak, and quiet courtyard acoustics.
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.18em] text-terracotta-text">
                    Direct Reservations
                  </dt>
                  <dd className="mt-1 font-serif text-2xl text-ocean">
                    Verified Availability
                  </dd>
                  <dd className="mt-1 text-xs leading-relaxed text-slateink">
                    Server-calculated rates with live overlap protection.
                  </dd>
                </div>
              </dl>

              <div className="chapter-01-reveal pt-1">
                <MagneticButton>
                  <Link to="/rooms" className="btn-secondary">
                    Browse All Residences
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </MagneticButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 02: THE RESIDENCES (Pinned Horizontal on tall lg+)
         ============================================================ */}
      <section
        id="residences"
        ref={gallerySectionRef}
        className={`section-space scroll-mt-[72px] overflow-hidden border-b border-limestone bg-chalk lg:scroll-mt-[84px] ${
          galleryPinned ? 'lg:pt-[108px] lg:pb-10' : ''
        }`}
      >
        <div className="editorial-container">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-eyebrow">02 / The Residences</p>
              <h2 className="mt-2.5 font-serif text-3xl leading-[1.04] text-ocean sm:text-4xl lg:text-5xl">
                Suites &amp; Rooms
              </h2>
            </div>

            <div className="flex items-center gap-4">
              {!loading && rooms.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGalleryStep(-1)}
                    aria-label="Previous residence"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-limestone bg-porcelain text-ocean transition-colors hover:border-ocean hover:bg-ocean hover:text-porcelain"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGalleryStep(1)}
                    aria-label="Next residence"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-limestone bg-porcelain text-ocean transition-colors hover:border-ocean hover:bg-ocean hover:text-porcelain"
                  >
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              <Link
                to="/rooms"
                className="group inline-flex items-center gap-2 border-b border-ocean/40 pb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-ocean transition-colors hover:border-terracotta hover:text-terracotta-text"
              >
                View Index
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.5}
                />
              </Link>
            </div>
          </div>

          {/* Scrubbed Horizontal Progress Hairline */}
          <div className="mt-6 hidden h-px w-full bg-limestone lg:block">
            <div
              ref={galleryProgressRef}
              className="h-full w-full origin-left bg-terracotta"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>

        <div className="mt-7 lg:mt-8">
          {loading ? (
            <div
              role="status"
              aria-label="Loading residences"
              className="editorial-container grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-3">
                  <div className="aspect-[16/10] animate-pulse bg-sand" />
                  <div className="h-4 w-24 animate-pulse bg-sand" />
                  <div className="h-7 w-2/3 animate-pulse bg-sand" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="editorial-container">
              <ErrorBanner
                title="Residences unavailable"
                message={error}
                onRetry={loadRooms}
              />
            </div>
          ) : rooms.length === 0 ? (
            <div className="editorial-container">
              <p className="border border-limestone bg-porcelain px-6 py-10 text-center text-sm text-slateink">
                No accommodations are currently open for booking. Please check back shortly.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden lg:block">
                <div className="editorial-container">
                  <div
                    ref={galleryViewportRef}
                    className={
                      galleryPinned
                        ? 'overflow-hidden'
                        : 'no-scrollbar overflow-x-auto snap-x snap-mandatory'
                    }
                  >
                    <div
                      ref={galleryTrackRef}
                      className={`flex w-full items-stretch pb-2 ${galleryPinned ? 'will-change-transform' : ''}`}
                      style={{ gap: 'var(--gallery-gap)' }}
                    >
                      {rooms.map((room, index) => (
                        <div
                          key={room.id}
                          style={{ flex: '0 0 calc((100% - 2 * var(--gallery-gap)) / 3)' }}
                          className={`min-w-0 ${galleryPinned ? '' : 'snap-start'}`}
                        >
                          <RoomCard
                            room={room}
                            index={index}
                            imageAspectClassName="aspect-[16/10] max-h-[300px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div
                ref={mobileCarouselRef}
                className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 sm:px-9 lg:hidden"
              >
                {rooms.map((room, index) => (
                  <div
                    key={room.id}
                    className="w-[82vw] max-w-[400px] shrink-0 snap-start"
                  >
                    <RoomCard
                      room={room}
                      index={index}
                      imageAspectClassName="aspect-[16/10]"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ============================================================
          CHAPTER 03: LIFE AT AURELIA (Interactive Experience Switcher)
         ============================================================ */}
      <section
        id="experiences"
        className="section-space scroll-mt-[72px] border-b border-limestone bg-sand/40 lg:scroll-mt-[84px]"
      >
        <div className="editorial-container">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="editorial-eyebrow">03 / Life at Aurelia</p>
              <h2 className="mt-2.5 font-serif text-3xl leading-[1.06] text-ocean sm:text-4xl lg:text-5xl">
                Quiet rhythms through the day.
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Sanctuary experiences"
              className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-limestone sm:gap-x-8"
            >
              {EXPERIENCES.map((item, idx) => {
                const isActive = item.id === activeExpId;
                return (
                  <button
                    key={item.id}
                    id={`exp-tab-${item.id}`}
                    type="button"
                    role="tab"
                    tabIndex={isActive ? 0 : -1}
                    aria-selected={isActive}
                    aria-controls={`exp-panel-${item.id}`}
                    onClick={() => setActiveExpId(item.id)}
                    onKeyDown={(e) => {
                      let nextIdx: number | null = null;
                      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % EXPERIENCES.length;
                      else if (e.key === 'ArrowLeft')
                        nextIdx = (idx - 1 + EXPERIENCES.length) % EXPERIENCES.length;
                      else if (e.key === 'Home') nextIdx = 0;
                      else if (e.key === 'End') nextIdx = EXPERIENCES.length - 1;
                      if (nextIdx !== null) {
                        e.preventDefault();
                        const next = EXPERIENCES[nextIdx];
                        if (next) {
                          setActiveExpId(next.id);
                          document.getElementById(`exp-tab-${next.id}`)?.focus();
                        }
                      }
                    }}
                    className={`relative shrink-0 whitespace-nowrap pb-3 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                      isActive ? 'text-ocean' : 'text-slateink hover:text-ocean'
                    }`}
                  >
                    <span className="mr-2 font-mono text-[11px] text-terracotta-text">
                      {item.index}
                    </span>
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="exp-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-ocean"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 lg:mt-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeExp.id}
                id={`exp-panel-${activeExp.id}`}
                role="tabpanel"
                aria-labelledby={`exp-tab-${activeExp.id}`}
                tabIndex={0}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-8 lg:grid-cols-[7fr_5fr] lg:items-center lg:gap-10"
              >
                <div>
                  <RoomImage
                    src={activeExp.image}
                    alt={`${activeExp.label} at Aurelia Grand Hotel`}
                    aspectClassName="aspect-[16/10]"
                  />
                </div>

                <div className="space-y-5">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-terracotta-text">
                    Moment {activeExp.index}
                  </p>
                  <h3 className="font-serif text-3xl leading-[1.08] text-ocean sm:text-4xl xl:text-[44px]">
                    {activeExp.title}
                  </h3>
                  <p className="text-sm leading-[1.85] text-slateink sm:text-base">
                    {activeExp.description}
                  </p>
                  <div className="border-t border-limestone pt-4 text-[11px] uppercase tracking-[0.16em] text-ocean">
                    {activeExp.detail}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 04: ARRIVAL & PRIVATE RESERVATIONS CLOSING BAND
         ============================================================ */}
      <section
        id="closing-band"
        className="section-space scroll-mt-[72px] bg-ocean-deep text-porcelain lg:scroll-mt-[84px]"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[7fr_4fr] lg:items-end lg:gap-10">
            <div className="space-y-5">
              <p className="closing-reveal text-[11px] font-medium uppercase tracking-[0.22em] text-sand/90">
                04 / Arrival &amp; Reservations
              </p>
              <h2 className="closing-reveal font-serif text-4xl leading-[1.03] text-porcelain sm:text-5xl lg:text-[58px]">
                Plan your stay directly with the house.
              </h2>
              <p className="closing-reveal max-w-xl text-sm leading-[1.8] text-porcelain/80 sm:text-base">
                Inspect live availability, print your official reservation folio, or
                retrieve an existing stay anytime using your reference code and email.
              </p>

              <div className="closing-reveal flex flex-wrap items-center gap-6 border-t border-porcelain/15 pt-5 text-xs text-porcelain/80">
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-sand/90" strokeWidth={1.5} />
                  Harbor Pavilion, Coastal Promenade
                </span>
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <Clock className="h-4 w-4 text-sand/90" strokeWidth={1.5} />
                  Check-in 3:00 PM &middot; Check-out 11:00 AM
                </span>
              </div>
            </div>

            <div className="closing-reveal flex flex-col gap-3 sm:flex-row lg:flex-col">
              <MagneticButton className="w-full">
                <Link
                  to="/rooms"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-porcelain px-7 py-3.5 text-sm font-semibold text-ocean transition-colors duration-300 hover:bg-champagne hover:text-ocean"
                >
                  Explore Residences
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </MagneticButton>
              <Link
                to="/bookings"
                className="inline-flex w-full items-center justify-center rounded-xl border border-porcelain/35 px-7 py-3.5 text-sm font-semibold text-porcelain transition-colors duration-300 hover:border-porcelain hover:bg-porcelain/10"
              >
                Find My Reservation
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
