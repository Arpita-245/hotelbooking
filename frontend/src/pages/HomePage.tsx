import { useEffect, useRef, useState } from 'react';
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

const EXPERIENCES: ExperienceItem[] = [
  {
    id: 'terrace',
    index: '01',
    label: 'The Pool Terrace',
    title: 'Sunlight across quiet limestone.',
    description:
      'Set slightly above the shoreline, the saltwater lap pool opens straight to the horizon. Shaded linen loungers and calm acoustics keep the terrace unhurried from first light through dusk.',
    image: '/images/exp-terrace.png',
    detail: 'Open daily for resident guests',
  },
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
  const { scrollTo } = useSmoothScroll();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeExpId, setActiveExpId] = useState<string>(EXPERIENCES[0]?.id ?? 'terrace');
  const activeExp =
    EXPERIENCES.find((item) => item.id === activeExpId) ?? EXPERIENCES[0]!;

  // Hero progressive image fallback: hero-pool -> hero-lobby -> ocean ground
  const [heroStage, setHeroStage] = useState<'pool' | 'lobby' | 'none'>('pool');
  const [heroLoaded, setHeroLoaded] = useState(false);

  // GSAP refs
  const pageRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroImageWrapRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroTitleWrapRef = useRef<HTMLDivElement>(null);
  const gallerySectionRef = useRef<HTMLElement>(null);
  const galleryViewportRef = useRef<HTMLDivElement>(null);
  const galleryTrackRef = useRef<HTMLDivElement>(null);
  const galleryProgressRef = useRef<HTMLDivElement>(null);
  const gallerySTRef = useRef<ScrollTrigger | null>(null);
  const mobileCarouselRef = useRef<HTMLDivElement>(null);
  const [galleryPinned, setGalleryPinned] = useState(false);

  useEffect(() => {
    const img = heroImgRef.current;
    if (img) {
      img.setAttribute('fetchpriority', 'high');
    }
  }, [heroStage]);

  const loadRooms = () => {
    setLoading(true);
    setError(null);
    api
      .getRooms()
      .then((res) => {
        setRooms(res.data);
      })
      .catch((err) => {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load residences right now.',
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRooms();
  }, []);

  // GSAP Hero Entrance Timeline, Parallax & Chapter Reveals
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const page = pageRef.current;
    if (!page) return;

    const ctx = gsap.context(() => {
      // Grid hairlines draw downward
      gsap.from('.hero-grid-line', {
        scaleY: 0,
        transformOrigin: 'top center',
        duration: 1.15,
        stagger: 0.08,
        ease: 'power3.out',
      });

      // Masked photography clip-path reveal + subtle scale settle
      if (heroImageWrapRef.current) {
        gsap.fromTo(
          heroImageWrapRef.current,
          { clipPath: 'inset(6% 0% 0% 0%)', scale: 1.08 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            scale: 1,
            duration: 1.35,
            ease: 'power3.out',
          },
        );
      }

      // Line-by-line masked headline rise
      gsap.from('.hero-reveal-line', {
        yPercent: 108,
        duration: 1.05,
        stagger: 0.12,
        delay: 0.18,
        ease: 'power4.out',
      });

      // Search strip settle
      gsap.from('.hero-search-dock', {
        y: 26,
        opacity: 0,
        duration: 0.9,
        delay: 0.45,
        ease: 'power3.out',
      });

      // Hero Scroll Depth Parallax (headline moves slightly slower than horizon frame)
      if (heroSectionRef.current && heroTitleWrapRef.current) {
        gsap.to(heroTitleWrapRef.current, {
          yPercent: 18,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (heroSectionRef.current && heroImageWrapRef.current) {
        gsap.to(heroImageWrapRef.current, {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // Chapter 01 reveal
      gsap.from('.chapter-01-reveal', {
        y: 36,
        opacity: 0,
        duration: 0.9,
        stagger: 0.14,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#chapter-01',
          start: 'top 76%',
          once: true,
        },
      });

      gsap.from('.chapter-01-media', {
        clipPath: 'inset(8% 0% 0% 0%)',
        duration: 1.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#chapter-01',
          start: 'top 78%',
          once: true,
        },
      });

      // Closing band gentle rise
      gsap.from('.closing-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#closing-band',
          start: 'top 80%',
          once: true,
        },
      });
    }, page);

    return () => ctx.revert();
  }, []);

  // GSAP Desktop Pinned Horizontal Room Gallery (gated on tall desktop viewports)
  useEffect(() => {
    if (rooms.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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

      mm.add('(min-width: 1024px) and (min-height: 760px)', () => {
        const getScrollDistance = () => {
          const cs = window.getComputedStyle(viewport);
          const contentWidth =
            viewport.clientWidth -
            parseFloat(cs.paddingLeft || '0') -
            parseFloat(cs.paddingRight || '0');
          return Math.max(0, track.scrollWidth - contentWidth);
        };

        if (getScrollDistance() <= 0) {
          setGalleryPinned(false);
          return () => {
            gallerySTRef.current = null;
          };
        }

        // Reset any native horizontal scroll offset before pinning
        viewport.scrollLeft = 0;
        setGalleryPinned(true);

        const tween = gsap.to(track, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${Math.max(480, getScrollDistance() * 1.05)}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onUpdate: (self) => {
              if (progress) {
                gsap.set(progress, { scaleX: self.progress });
              }
            },
          },
        });

        gallerySTRef.current = tween.scrollTrigger ?? null;

        return () => {
          gallerySTRef.current = null;
          setGalleryPinned(false);
        };
      });
    }, section);

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 240);

    return () => {
      window.clearTimeout(refreshTimer);
      gallerySTRef.current = null;
      setGalleryPinned(false);
      ctx.revert();
    };
  }, [rooms]);

  const handleGalleryStep = (direction: -1 | 1) => {
    const st = gallerySTRef.current;
    if (st && galleryPinned && window.innerWidth >= 1024) {
      const span = st.end - st.start;
      const step = Math.max(span / Math.max(1, rooms.length - 1), 220);
      const target = Math.max(st.start, Math.min(st.end, window.scrollY + direction * step));
      scrollTo(target, false);
      return;
    }

    const desktopViewport = galleryViewportRef.current;
    if (desktopViewport && window.innerWidth >= 1024) {
      desktopViewport.scrollBy({
        left: direction * Math.round(desktopViewport.clientWidth * 0.72),
        behavior: 'smooth',
      });
      return;
    }

    if (mobileCarouselRef.current) {
      const amount = Math.round(mobileCarouselRef.current.clientWidth * 0.85);
      mobileCarouselRef.current.scrollBy({
        left: direction * amount,
        behavior: 'smooth',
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
        className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-ocean"
      >
        {/* Full-bleed background photograph with WebP negotiation */}
        <div
          ref={heroImageWrapRef}
          className="absolute inset-0 will-change-transform"
        >
          {heroStage !== 'none' && (
            <picture className="block h-full w-full">
              <source srcSet={heroWebp} type="image/webp" />
              <img
                ref={heroImgRef}
                src={heroPng}
                alt={
                  heroStage === 'pool'
                    ? 'Aurelia Grand coastal infinity pool overlooking calm horizon waters'
                    : 'Aurelia Grand sunlit travertine lobby with sculptural arches'
                }
                loading="eager"
                decoding="sync"
                onLoad={() => {
                  setHeroLoaded(true);
                  ScrollTrigger.refresh();
                }}
                onError={handleHeroError}
                className={`h-full w-full object-cover object-center transition-opacity duration-700 ${
                  heroLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </picture>
          )}
        </div>

        {/* Restrained layered ocean scrim for crisp contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ocean-deep/85 via-ocean/25 to-ocean-deep/45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ocean/70 via-ocean/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-ocean-deep/75 via-ocean-deep/30 to-transparent"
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

        {/* Spacer for header height */}
        <div className="h-[72px] shrink-0 lg:h-20" />

        {/* Oversized Editorial Headline with Parallax Depth */}
        <div
          ref={heroTitleWrapRef}
          className="editorial-container relative z-10 my-auto py-4 sm:py-7 lg:py-8 will-change-transform"
        >
          <div className="overflow-hidden">
            <p className="hero-reveal-line text-[10px] font-medium uppercase tracking-[0.34em] text-sand sm:text-[11px]">
              Coastal Sanctuary &middot; Direct Reservations
            </p>
          </div>

          <h1 className="mt-3 font-serif font-light text-porcelain sm:mt-4">
            <span className="block overflow-hidden pb-1">
              <span className="hero-reveal-line block text-[clamp(3.3rem,10.8vw,9.2rem)] uppercase leading-[0.88] tracking-[-0.03em]">
                Aurelia
              </span>
            </span>
            <span className="block overflow-hidden pb-3 sm:pl-[6%]">
              <span className="hero-reveal-line block text-[clamp(2.2rem,6.3vw,5.4rem)] italic font-light leading-[0.94] tracking-[-0.015em] text-sand">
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
              className="group hidden items-center gap-3 text-[10px] font-medium uppercase tracking-[0.26em] text-porcelain/85 transition-colors hover:text-white sm:inline-flex"
            >
              <span>Scroll to explore</span>
              <span className="relative h-8 w-px overflow-hidden bg-white/30">
                <span className="absolute inset-x-0 top-0 h-4 bg-porcelain transition-transform duration-500 group-hover:translate-y-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Lower Architectural Horizon Plane + Flush Availability Search Strip */}
        <div className="relative z-20 mt-auto">
          <div className="editorial-container pb-0">
            <div className="hero-search-dock border-x border-limestone shadow-floating">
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
        className="border-b border-limestone bg-porcelain py-24 lg:py-32"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            {/* Left Vertical Editorial Frame */}
            <div className="lg:col-span-5">
              <div className="chapter-01-media overflow-hidden">
                <RoomImage
                  src="/images/room-single-courtyard.png"
                  alt="Quiet walled courtyard architecture bathed in soft daylight at Aurelia Grand"
                  aspectClassName="aspect-[4/5]"
                />
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-limestone pt-2.5 text-[10px] uppercase tracking-[0.2em] text-slateink">
                <span>Plate 01</span>
                <span>Courtyard Light Study</span>
              </div>
            </div>

            {/* Right Spacious Editorial Copy */}
            <div className="space-y-8 lg:col-span-6 lg:col-start-7">
              <div className="chapter-01-reveal">
                <p className="editorial-eyebrow">01 / Architecture &amp; Quiet Light</p>
                <h2 className="mt-4 font-serif text-4xl leading-[1.06] text-ocean sm:text-5xl lg:text-[58px]">
                  Spaces built around shadow, limestone, and open water.
                </h2>
              </div>

              <p className="chapter-01-reveal max-w-xl text-sm leading-[1.9] text-slateink sm:text-base">
                Every wing at Aurelia Grand keeps to calm proportions: pale plaster walls,
                brushed bronze hardware, woven linen, and shaded terraces that soften
                afternoon glare. Reservations run directly from live room availability with
                transparent nightly pricing and protected reference codes.
              </p>

              <dl className="chapter-01-reveal grid grid-cols-1 gap-6 border-t border-limestone pt-8 sm:grid-cols-2">
                <div>
                  <dt className="text-[10px] font-medium uppercase tracking-[0.2em] text-terracotta-text">
                    Design Discipline
                  </dt>
                  <dd className="mt-1.5 font-serif text-2xl text-ocean">
                    Restrained Materiality
                  </dd>
                  <dd className="mt-1 text-xs leading-relaxed text-slateink">
                    Travertine stone, pale oak, and quiet courtyard acoustics.
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-medium uppercase tracking-[0.2em] text-terracotta-text">
                    Direct Reservations
                  </dt>
                  <dd className="mt-1.5 font-serif text-2xl text-ocean">
                    Verified Availability
                  </dd>
                  <dd className="mt-1 text-xs leading-relaxed text-slateink">
                    Server-calculated rates and database protection against overlap.
                  </dd>
                </div>
              </dl>

              <div className="chapter-01-reveal pt-2">
                <MagneticButton>
                  <Link to="/rooms" className="btn-secondary">
                    Browse All Residences
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </MagneticButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 02: THE RESIDENCES (Pinned Horizontal Gallery on lg+)
         ============================================================ */}
      <section
        id="residences"
        ref={gallerySectionRef}
        className="overflow-hidden border-b border-limestone bg-chalk py-20 lg:flex lg:min-h-[100svh] lg:flex-col lg:justify-center lg:pt-24 lg:pb-12"
      >
        <div className="editorial-container">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-eyebrow">02 / The Residences</p>
              <h2 className="mt-3 font-serif text-4xl leading-[1.04] text-ocean sm:text-5xl lg:text-[54px]">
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
                    className="inline-flex h-10 w-10 items-center justify-center border border-limestone bg-porcelain text-ocean transition-colors hover:border-ocean hover:bg-ocean hover:text-porcelain"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGalleryStep(1)}
                    aria-label="Next residence"
                    className="inline-flex h-10 w-10 items-center justify-center border border-limestone bg-porcelain text-ocean transition-colors hover:border-ocean hover:bg-ocean hover:text-porcelain"
                  >
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              <Link
                to="/rooms"
                className="group inline-flex items-center gap-2 border-b border-ocean/40 pb-1 text-[10px] font-medium uppercase tracking-[0.2em] text-ocean transition-colors hover:border-terracotta hover:text-terracotta-text"
              >
                View Index
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          {/* Scrubbed Horizontal Progress Hairline */}
          <div className="mt-8 hidden h-px w-full bg-limestone lg:block">
            <div
              ref={galleryProgressRef}
              className="h-full w-full origin-left bg-terracotta"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>

        <div className="mt-10">
          {loading ? (
            <div className="editorial-container grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-4">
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
              <p className="border border-limestone bg-porcelain px-6 py-12 text-center text-sm text-slateink">
                No accommodations are currently open for booking. Please check back shortly.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Track: GSAP pinned on tall viewports, scroll-snap carousel on short/reduced-motion */}
              <div className="hidden lg:block">
                <div
                  ref={galleryViewportRef}
                  className={`editorial-container ${
                    galleryPinned
                      ? 'overflow-hidden'
                      : 'no-scrollbar overflow-x-auto snap-x snap-mandatory'
                  }`}
                >
                  <div
                    ref={galleryTrackRef}
                    className="flex w-max items-stretch gap-8 pb-2 pr-4 will-change-transform xl:gap-10"
                  >
                    {rooms.map((room, index) => (
                      <div
                        key={room.id}
                        className={`w-[430px] shrink-0 xl:w-[490px] ${
                          galleryPinned ? '' : 'snap-start'
                        }`}
                      >
                        <RoomCard
                          room={room}
                          index={index}
                          imageAspectClassName="aspect-[16/9] max-h-[38vh]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tablet / Mobile CSS Scroll-Snap Carousel */}
              <div
                ref={mobileCarouselRef}
                className="no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-4 sm:px-8 lg:hidden"
              >
                {rooms.map((room, index) => (
                  <div
                    key={room.id}
                    className="w-[84vw] max-w-[420px] shrink-0 snap-start"
                  >
                    <RoomCard room={room} index={index} />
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
        className="border-b border-limestone bg-sand/40 py-24 lg:py-32"
      >
        <div className="editorial-container">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="editorial-eyebrow">03 / Life at Aurelia</p>
              <h2 className="mt-3 font-serif text-4xl leading-[1.06] text-ocean sm:text-5xl">
                Quiet rhythms through the day.
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Sanctuary experiences"
              className="no-scrollbar flex items-center gap-6 overflow-x-auto border-b border-limestone pb-1 sm:gap-8"
            >
              {EXPERIENCES.map((item) => {
                const isActive = item.id === activeExpId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveExpId(item.id)}
                    className={`relative shrink-0 pb-3 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
                      isActive ? 'text-ocean' : 'text-slateink hover:text-ocean'
                    }`}
                  >
                    <span className="mr-2 font-mono text-[10px] text-terracotta-text">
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

          <div className="mt-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeExp.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-14"
              >
                <div className="lg:col-span-7">
                  <RoomImage
                    src={activeExp.image}
                    alt={`${activeExp.label} at Aurelia Grand Hotel`}
                    aspectClassName="aspect-[16/10]"
                  />
                </div>

                <div className="space-y-6 lg:col-span-5">
                  <p className="font-mono text-xs uppercase tracking-[0.22em] text-terracotta-text">
                    Moment {activeExp.index}
                  </p>
                  <h3 className="font-serif text-4xl leading-[1.08] text-ocean sm:text-[44px]">
                    {activeExp.title}
                  </h3>
                  <p className="text-sm leading-[1.9] text-slateink sm:text-base">
                    {activeExp.description}
                  </p>
                  <div className="border-t border-limestone pt-5 text-xs uppercase tracking-[0.18em] text-ocean">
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
        className="bg-ocean-deep py-24 text-porcelain lg:py-32"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            <div className="space-y-6 lg:col-span-7">
              <p className="closing-reveal text-[11px] font-medium uppercase tracking-[0.24em] text-bronze">
                04 / Arrival &amp; Reservations
              </p>
              <h2 className="closing-reveal font-serif text-4xl leading-[1.02] text-porcelain sm:text-6xl lg:text-[66px]">
                Plan your stay directly with the house.
              </h2>
              <p className="closing-reveal max-w-xl text-sm leading-[1.85] text-porcelain/80 sm:text-base">
                Inspect live availability, print your official reservation folio, or
                retrieve an existing stay anytime using your reference code and email.
              </p>

              <div className="closing-reveal flex flex-wrap items-center gap-8 border-t border-porcelain/15 pt-7 text-xs text-porcelain/80">
                <span className="inline-flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-bronze" strokeWidth={1.5} />
                  Harbor Pavilion, Coastal Promenade
                </span>
                <span className="inline-flex items-center gap-2.5 tabular-nums">
                  <Clock className="h-4 w-4 text-bronze" strokeWidth={1.5} />
                  Check-in 3:00 PM &middot; Check-out 11:00 AM
                </span>
              </div>
            </div>

            <div className="closing-reveal flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:col-start-9 lg:flex-col">
              <MagneticButton className="w-full">
                <Link
                  to="/rooms"
                  className="inline-flex w-full items-center justify-center gap-2 bg-porcelain px-7 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-ocean transition-colors duration-300 hover:bg-terracotta hover:text-porcelain"
                >
                  Explore Residences
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </MagneticButton>
              <Link
                to="/bookings"
                className="inline-flex w-full items-center justify-center border border-porcelain/35 px-7 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-porcelain transition-colors duration-300 hover:border-porcelain hover:bg-porcelain/10"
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
