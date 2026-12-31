import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';

export function NotFoundPage() {
  return (
    <div className="editorial-container flex min-h-[38vh] flex-col items-center justify-center py-12 text-center lg:py-16">
      <BrandLogo
        variant="monogram"
        tone="charcoal"
        animateEntrance
        sizeClassName="h-[46px]"
        className="mb-6"
      />
      <p className="editorial-eyebrow">404 / Page Not Found</p>
      <h1 className="mt-3 font-serif text-5xl text-ocean sm:text-6xl">
        This wing is quiet.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-slateink">
        The address you requested could not be found. Return to the main promenade or
        browse open residences.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          Return Home
        </Link>
        <Link to="/rooms" className="btn-secondary">
          Browse Residences
        </Link>
      </div>
    </div>
  );
}
