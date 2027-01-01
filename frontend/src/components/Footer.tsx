import { Link } from 'react-router-dom';
import { Clock, Lock, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="no-print border-t border-white/10 bg-ocean text-white">
      <div className="editorial-container py-12 lg:py-14">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.3fr_0.9fr] lg:gap-10">
          <div className="min-w-0">
            <Link
              to="/"
              aria-label="Aurelia Grand Hotel home"
              className="inline-flex items-center bg-transparent"
            >
              <BrandLogo tone="white" loading="lazy" sizeClassName="h-[36px] lg:h-[44px]" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              A contemporary coastal sanctuary along the waterfront promenade. Direct
              reservations with transparent nightly rates and instant confirmation.
            </p>
          </div>

          <nav aria-label="Footer" className="min-w-0">
            <h2 className="font-sans text-xs font-semibold tracking-[0.06em] text-champagne">
              Explore
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/" className="transition-colors hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/rooms" className="transition-colors hover:text-white">
                  Rooms &amp; Suites
                </Link>
              </li>
              <li>
                <Link to="/bookings" className="transition-colors hover:text-white">
                  My Stays
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition-colors hover:text-white">
                  Guest Sign In
                </Link>
              </li>
            </ul>
          </nav>

          <div className="min-w-0">
            <h2 className="font-sans text-xs font-semibold tracking-[0.06em] text-champagne">
              Contact
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" strokeWidth={1.6} aria-hidden="true" />
                <span className="min-w-0 break-words">Harbor Pavilion, Coastal Promenade</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-champagne" strokeWidth={1.6} aria-hidden="true" />
                <span className="tabular-nums">+41 22 555 0194</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-champagne" strokeWidth={1.6} aria-hidden="true" />
                <span className="min-w-0 break-words">concierge@aureliagrand.com</span>
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <h2 className="font-sans text-xs font-semibold tracking-[0.06em] text-champagne">
              Check-in Hours
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-champagne" strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <p className="text-xs text-white/60">Check-in</p>
                  <p className="tabular-nums">From 3:00 PM</p>
                </div>
              </li>
              <li className="pl-[26px]">
                <p className="text-xs text-white/60">Check-out</p>
                <p className="tabular-nums">Until 11:00 AM</p>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/15 pt-6 text-xs text-white/65 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} Aurelia Grand Hotel. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>Direct Reservations &middot; Verified Availability</span>
            <Link
              to="/staff/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 transition-colors hover:border-champagne/60 hover:text-white"
            >
              <Lock className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
