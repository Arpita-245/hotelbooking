import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="no-print border-t border-stoneborder bg-espresso text-alabaster">
      <div className="editorial-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <BrandLogo inverted />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-alabaster/75">
              An intimate sanctuary of travertine stone, warm oak, and unhurried
              service — conceived for travellers who value architectural calm and
              thoughtful hospitality.
            </p>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-brass">
              Explore
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-alabaster/80">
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
                  Staff Management
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-brass">
              Concierge Desk
            </h3>
            <ul className="mt-5 space-y-3.5 text-sm text-alabaster/80">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                <span>248 Belvedere Terrace, Geneva Quarter</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                <span className="tabular-nums">+41 22 555 0194</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                <span>concierge@aureliagrand.com</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-brass">
              Stay Hours
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-alabaster/80">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass" strokeWidth={1.6} />
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-alabaster/60">
                    Check-in
                  </p>
                  <p className="tabular-nums">From 3:00 PM</p>
                </div>
              </li>
              <li className="pl-6">
                <p className="text-xs uppercase tracking-[0.14em] text-alabaster/60">
                  Check-out
                </p>
                <p className="tabular-nums">Until 11:00 AM</p>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-alabaster/15 pt-8 text-xs text-alabaster/65 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} Aurelia Grand Hotel. All rights reserved.</p>
          <p className="tracking-[0.08em]">
            Direct Reservations &middot; Best Available Rate Guarantee
          </p>
        </div>
      </div>
    </footer>
  );
}
