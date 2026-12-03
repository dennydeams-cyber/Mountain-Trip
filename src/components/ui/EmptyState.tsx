import { ReactNode } from 'react';
import { AlertCircle, Compass } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  variant?: 'empty' | 'error';
}

export function EmptyState({
  title,
  description,
  action,
  variant = 'empty',
}: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] px-6 py-12 text-center">
      <div
        className={`mx-auto flex h-11 w-11 items-center justify-center rounded-lg ${
          variant === 'error'
            ? 'bg-red-900/10 text-red-900'
            : 'bg-[#172C28]/8 text-[#172C28]'
        }`}
      >
        {variant === 'error' ? (
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Compass className="h-5 w-5" aria-hidden="true" />
        )}
      </div>
      <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-[#172C28]">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#343C39]">
        {description}
      </p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
