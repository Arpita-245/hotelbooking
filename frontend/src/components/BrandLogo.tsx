interface BrandLogoProps {
  inverted?: boolean;
  compact?: boolean;
}

export function BrandLogo({ inverted = false, compact = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-3 select-none">
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border font-serif text-sm tracking-wider transition-colors ${
          inverted
            ? 'border-alabaster/40 text-alabaster'
            : 'border-brass/70 text-espresso'
        }`}
      >
        AG
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-serif text-lg tracking-[0.06em] transition-colors ${
            inverted ? 'text-alabaster' : 'text-espresso'
          }`}
        >
          Aurelia Grand
        </span>
        {!compact && (
          <span
            className={`mt-1 text-[10px] font-medium uppercase tracking-[0.26em] transition-colors ${
              inverted ? 'text-alabaster/75' : 'text-mutedstone'
            }`}
          >
            Hotel &amp; Residences
          </span>
        )}
      </span>
    </span>
  );
}
