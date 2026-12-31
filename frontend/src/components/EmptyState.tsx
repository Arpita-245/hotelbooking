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
      className={`flex flex-col items-center justify-center border border-limestone bg-chalk px-6 py-16 text-center ${className}`}
    >
      <div className="mb-5 flex h-12 w-12 items-center justify-center border border-bronze/60 bg-porcelain text-ocean">
        {icon ?? <Compass className="h-5 w-5" strokeWidth={1.4} />}
      </div>
      <h3 className="font-serif text-3xl text-ocean">{title}</h3>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slateink">
        {description}
      </p>
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
