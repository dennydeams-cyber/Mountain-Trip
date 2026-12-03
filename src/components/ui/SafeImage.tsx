import { useState } from 'react';
import { Mountain } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  priority?: boolean;
}

function resolveImageSrc(src: string): string {
  // Preview data stores these assets as root-relative paths. Prefix Vite's
  // configured base so they also resolve when deployed under /Mountain-Trip/.
  if (src.startsWith('/src/assets/images/')) {
    return `${import.meta.env.BASE_URL}${src.slice(1)}`;
  }

  return src;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  priority = false,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = src ? resolveImageSrc(src) : undefined;

  if (!resolvedSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#172C28] via-[#223E39] to-[#343C39] text-[#F5F3ED] ${className}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 400 260"
          className="absolute inset-0 h-full w-full opacity-20"
          preserveAspectRatio="none"
        >
          <path
            d="M0 190 Q90 140 180 175 T360 150 L400 160 L400 260 L0 260 Z"
            fill="none"
            stroke="#D9A86C"
            strokeWidth="1.2"
          />
          <path
            d="M0 215 Q110 165 210 195 T400 180"
            fill="none"
            stroke="#D9A86C"
            strokeWidth="1"
          />
          <path
            d="M0 165 Q80 110 165 145 T340 120 L400 135"
            fill="none"
            stroke="#F5F3ED"
            strokeWidth="0.8"
          />
        </svg>
        <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
          <Mountain className="h-7 w-7 text-[#D9A86C]" strokeWidth={1.5} />
          {fallbackTitle && (
            <span className="font-display text-sm font-semibold tracking-tight text-[#F5F3ED]/90">
              {fallbackTitle}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
