interface BrandLogoProps {
  inverted?: boolean;
  compact?: boolean;
}

export function BrandLogo({ inverted = false, compact = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-3 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 transition-colors duration-300 ${
          inverted ? 'text-porcelain' : 'text-ocean'
        }`}
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          stroke={inverted ? 'rgba(247,246,242,0.55)' : '#9C8566'}
          strokeWidth="1"
        />
        <path
          d="M11 26L18 9L25 26"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="square"
        />
        <path
          d="M13.5 21H22.5"
          stroke={inverted ? '#E9E2D5' : '#A3573B'}
          strokeWidth="1"
        />
        <path
          d="M8 29.5H28"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeOpacity="0.45"
        />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-serif text-[20px] font-medium tracking-[0.14em] uppercase transition-colors duration-300 ${
            inverted ? 'text-porcelain' : 'text-ocean'
          }`}
        >
          Aurelia Grand
        </span>
        {!compact && (
          <span
            className={`mt-1 text-[9px] font-medium uppercase tracking-[0.32em] transition-colors duration-300 ${
              inverted ? 'text-porcelain/75' : 'text-slateink'
            }`}
          >
            Coastal Sanctuary
          </span>
        )}
      </span>
    </span>
  );
}
