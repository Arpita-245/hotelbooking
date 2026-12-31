import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Compass, KeyRound, MapPin, Sparkles } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { RoomGridSkeleton } from '../components/LoadingSkeleton';
import { RoomCard } from '../components/RoomCard';
import { SearchBar } from '../components/SearchBar';
import { api, ApiClientError } from '../lib/api';
import type { Room } from '../types/api';

const PILLARS = [
  {
    icon: Compass,
    title: 'Architectural Serenity',
    description:
      'Travertine hallways, lime-washed walls, and courtyard greenery soften the rhythm of the city outside.',
  },
  {
    icon: Sparkles,
    title: 'Curated Comfort',
    description:
      'Eight individually styled rooms and residences dressed in Belgian linen, brushed brass, and natural oak.',
  },
  {
    icon: KeyRound,
    title: 'Concierge Care',
    description:
      'Direct reservations with transparent nightly rates, effortless arrival coordination, and instant confirmation.',
  },
];

export function HomePage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const loadFeatured = () => {
    setLoading(true);
    setError(null);
    api
      .getRooms()
      .then((res) => {
        // Feature a balanced cross-section of suites and rooms from live API response
        const ordered = [...res.data].sort((a, b) => b.pricePerNight - a.pricePerNight);
        setRooms(ordered.slice(0, 3));
      })
      .catch((err) => {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load featured accommodations right now.',
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFeatured();
  }, []);

  return (
    <div>
      {/* Full-Bleed Immersive Hero */}
      <section className="relative flex min-h-[86svh] flex-col justify-end overflow-hidden bg-espresso pb-12 pt-32 sm:pb-16 lg:min-h-[90svh] lg:pb-20">
        {!heroFailed && (
          <img
            src="/images/hero-lobby.png"
            alt="Aurelia Grand Hotel sunlit travertine lobby with sculptural arches and warm brass lighting"
            onLoad={() => setHeroLoaded(true)}
            onError={() => setHeroFailed(true)}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
              heroLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/40 to-espresso/50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-espresso/75 via-espresso/30 to-transparent"
        />

        <div className="editorial-container relative z-10">
          <div className="max-w-2xl animate-fade-in">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#E6CFA6]">
              Belvedere Terrace &middot; Est. 1928
            </p>
            <h1 className="mt-4 font-serif text-4xl font-normal leading-[1.08] tracking-[-0.01em] text-alabaster sm:text-6xl lg:text-[66px]">
              Quiet luxury, composed in stone &amp; light.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-alabaster/85 sm:text-lg">
              A restored boutique residence of eight intimate rooms and suites — built for
              unhurried mornings, tactile calm, and effortless stays.
            </p>
          </div>

          {/* Floating Crisp Ivory Availability Search Bar */}
          <div className="mt-10 max-w-4xl animate-fade-in lg:mt-12">
            <SearchBar />
          </div>
        </div>
      </section>

      {/* Editorial Story & Pillars */}
      <section className="border-b border-stoneborder bg-alabaster py-20 lg:py-28">
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <p className="editorial-eyebrow">The Residence</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight text-espresso sm:text-4xl lg:text-[42px]">
                A sanctuary shaped around stillness rather than spectacle.
              </h2>
            </div>
            <div className="lg:col-span-5 lg:col-start-8">
              <p className="text-sm leading-[1.85] text-mutedstone sm:text-base">
                Every stay at Aurelia Grand begins with proportion, natural daylight, and
                thoughtful restraint. Reserve directly for real-time availability, instant
                confirmation codes, and seamless reservation management.
              </p>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-10 border-t border-stoneborder pt-12 md:grid-cols-3">
            {PILLARS.map(({ icon: Icon, title, description }) => (
              <div key={title} className="space-y-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-brass/50 bg-white text-brass-text">
                  <Icon className="h-4 w-4" strokeWidth={1.6} />
                </div>
                <h3 className="font-serif text-xl text-espresso">{title}</h3>
                <p className="text-sm leading-relaxed text-mutedstone">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Rooms (Live API Data) */}
      <section className="bg-white py-20 lg:py-28">
        <div className="editorial-container">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="editorial-eyebrow">Signature Collection</p>
              <h2 className="mt-2.5 font-serif text-3xl text-espresso sm:text-4xl">
                Featured Rooms &amp; Suites
              </h2>
            </div>
            <Link
              to="/rooms"
              className="group inline-flex items-center gap-2 border-b border-espresso/30 pb-1 text-xs font-medium uppercase tracking-[0.18em] text-espresso transition-colors hover:border-brass hover:text-brass-text"
            >
              View All Accommodations
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-12">
            {loading ? (
              <RoomGridSkeleton count={3} />
            ) : error ? (
              <ErrorBanner
                title="Featured rooms unavailable"
                message={error}
                onRetry={loadFeatured}
              />
            ) : rooms.length === 0 ? (
              <p className="rounded-sm border border-stoneborder bg-alabaster px-6 py-12 text-center text-sm text-mutedstone">
                No accommodations are currently open for booking. Please check back shortly.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                {rooms.map((room) => (
                  <RoomCard key={room.id} room={room} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Hospitality Details & Location Band */}
      <section className="border-t border-stoneborder bg-alabaster py-20 lg:py-24">
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-6">
              <p className="editorial-eyebrow">Visit &amp; Concierge</p>
              <h2 className="font-serif text-3xl leading-tight text-espresso sm:text-4xl">
                In the quiet heart of Belvedere Terrace.
              </h2>
              <p className="max-w-lg text-sm leading-[1.85] text-mutedstone sm:text-base">
                Steps from botanical gardens, gallery courtyards, and waterfront promenades,
                Aurelia Grand welcomes guests around the clock with seamless digital check-in
                coordination and bespoke local itineraries.
              </p>

              <div className="grid grid-cols-1 gap-6 border-t border-stoneborder pt-6 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-mutedstone">
                      Address
                    </p>
                    <p className="mt-1 text-sm text-espresso">
                      248 Belvedere Terrace, Geneva Quarter
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-mutedstone">
                      Check-In / Check-Out
                    </p>
                    <p className="mt-1 text-sm text-espresso tabular-nums">
                      3:00 PM / 11:00 AM
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 lg:col-start-8">
              <div className="rounded-sm border border-stoneborder bg-white p-8 sm:p-10 shadow-card">
                <p className="editorial-eyebrow">Direct Booking</p>
                <h3 className="mt-2 font-serif text-2xl text-espresso">
                  Already have a reservation?
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-mutedstone">
                  Retrieve your printable receipt or manage your stay using your reference
                  code and email — or sign in to view all bookings tied to your account.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <Link to="/bookings" className="btn-primary flex-1">
                    Manage My Stay
                  </Link>
                  <Link to="/rooms" className="btn-secondary flex-1">
                    Browse Rooms
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
