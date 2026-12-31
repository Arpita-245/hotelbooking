import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="no-print border-t border-limestone/20 bg-ocean text-porcelain">
      <div className="editorial-container py-10 sm:py-12 lg:py-14">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.3fr_0.9fr] lg:gap-8 xl:gap-12">
          <div className="min-w-0">
            <Link
              to="/"
              aria-label="Aurelia Grand Hotel home"
              className="inline-flex items-center bg-transparent"
            >
              <BrandLogo tone="white" loading="lazy" sizeClassName="h-[36px] lg:h-[44px]" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-[1.75] text-porcelain/80">
              Limestone architecture, open horizon terraces, and quiet residences along the
              waterfront promenade. Direct reservations with transparent nightly rates.
            </p>
          </div>

          <nav aria-label="Footer" className="min-w-0">
            <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-sand/90">
              Directory
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-porcelain/80">
              <li>
                <Link to="/" className="transition-colors hover:text-white">
                  Sanctuary Home
                </Link>
              </li>
              <li>
                <Link to="/rooms" className="transition-colors hover:text-white">
                  Rooms &amp; Suites
                </Link>
              </li>
              <li>
                <Link to="/bookings" className="transition-colors hover:text-white">
                  Find My Reservation
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition-colors hover:text-white">
                  Guest Sign In
                </Link>
              </li>
              <li>
                <Link to="/admin" className="transition-colors hover:text-white">
                  Staff Console
                </Link>
              </li>
            </ul>
          </nav>

          <div className="min-w-0">
            <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-sand/90">
              Concierge Desk
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-porcelain/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} aria-hidden="true" />
                <span className="min-w-0 break-words">Harbor Pavilion, Coastal Promenade</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} aria-hidden="true" />
                <span className="tabular-nums">+41 22 555 0194</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} aria-hidden="true" />
                <span className="min-w-0 break-words">concierge@aureliagrand.com</span>
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-sand/90">
              Arrival Hours
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-porcelain/80">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-porcelain/65">
                    Check-in
                  </p>
                  <p className="tabular-nums">From 3:00 PM</p>
                </div>
              </li>
              <li className="pl-[26px]">
                <p className="text-[11px] uppercase tracking-[0.14em] text-porcelain/65">
                  Check-out
                </p>
                <p className="tabular-nums">Until 11:00 AM</p>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2.5 border-t border-porcelain/15 pt-6 text-xs text-porcelain/70 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} Aurelia Grand Hotel. All rights reserved.</p>
          <p className="tracking-[0.06em]">Direct Reservations &middot; Verified Availability</p>
        </div>
      </div>
    </footer>
  );
}
