import type { ReactNode } from 'react';
import { Compass } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-sm border border-stoneborder bg-white px-6 py-16 text-center ${className}`}
    >
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-brass/40 bg-alabaster text-brass-text">
        {icon ?? <Compass className="h-5 w-5" strokeWidth={1.5} />}
      </div>
      <h3 className="font-serif text-2xl text-espresso">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-mutedstone">
        {description}
      </p>
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
