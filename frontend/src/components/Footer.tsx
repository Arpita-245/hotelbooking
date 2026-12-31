import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="no-print border-t border-limestone/20 bg-ocean text-porcelain">
      <div className="editorial-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" aria-label="Aurelia Grand Hotel home" className="inline-flex items-center bg-transparent">
              <BrandLogo tone="ivory" sizeClassName="h-[36px] lg:h-[44px]" />
            </Link>
            <p className="mt-6 max-w-sm text-sm leading-[1.8] text-porcelain/75">
              Limestone architecture, open horizon terraces, and quiet residences along the
              waterfront promenade. Direct reservations with transparent nightly rates.
            </p>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-sans text-[10px] font-medium uppercase tracking-[0.24em] text-sand/90">
              Directory
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-porcelain/80">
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
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-sans text-[10px] font-medium uppercase tracking-[0.24em] text-sand/90">
              Concierge Desk
            </h3>
            <ul className="mt-5 space-y-3.5 text-sm text-porcelain/80">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} />
                <span>Harbor Pavilion, Coastal Promenade</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} />
                <span className="tabular-nums">+41 22 555 0194</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} />
                <span>concierge@aureliagrand.com</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-sans text-[10px] font-medium uppercase tracking-[0.24em] text-sand/90">
              Arrival Hours
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-porcelain/80">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sand/90" strokeWidth={1.5} />
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-porcelain/60">
                    Check-in
                  </p>
                  <p className="tabular-nums">From 3:00 PM</p>
                </div>
              </li>
              <li className="pl-6">
                <p className="text-[10px] uppercase tracking-[0.18em] text-porcelain/60">
                  Check-out
                </p>
                <p className="tabular-nums">Until 11:00 AM</p>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-porcelain/15 pt-8 text-xs text-porcelain/65 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} Aurelia Grand Hotel. All rights reserved.</p>
          <p className="tracking-[0.08em]">
            Direct Reservations &middot; Protected Reference Access
          </p>
        </div>
      </div>
    </footer>
  );
}
