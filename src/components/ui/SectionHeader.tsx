import { ReactNode } from 'react';

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  dark?: boolean;
}

export function SectionHeader({
  kicker,
  title,
  description,
  action,
  dark = false,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {kicker && (
          <p
            className={`mb-2 text-xs font-medium tracking-wide ${
              dark ? 'text-[#D9A86C]' : 'text-[#343C39]/75'
            }`}
          >
            {kicker}
          </p>
        )}
        <h2
          className={`font-display text-2xl font-bold tracking-tight sm:text-3xl ${
            dark ? 'text-[#F5F3ED]' : 'text-[#172C28]'
          }`}
        >
          {title}
        </h2>
        {description && (
          <p
            className={`mt-2.5 text-base leading-relaxed ${
              dark ? 'text-[#F5F3ED]/80' : 'text-[#343C39]'
            }`}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
