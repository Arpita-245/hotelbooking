import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="editorial-container flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="editorial-eyebrow">404 &middot; Page Not Found</p>
      <h1 className="mt-3 font-serif text-4xl text-espresso sm:text-5xl">
        This corridor leads nowhere.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-mutedstone">
        The page you requested may have moved or does not exist. Allow us to guide you back
        to our residence.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          Return Home
        </Link>
        <Link to="/rooms" className="btn-secondary">
          Browse Rooms
        </Link>
      </div>
    </div>
  );
}
