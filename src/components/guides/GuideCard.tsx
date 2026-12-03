import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import type { PublicGuideRecord } from '../../types';
import { SafeImage } from '../ui/SafeImage';

interface GuideCardProps {
  guide: PublicGuideRecord;
}

export function GuideCard({ guide }: GuideCardProps) {
  return (
    <Link
      to={`/guides/${guide.id}`}
      className="group flex flex-col justify-between rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 transition-colors duration-150 hover:border-[#172C28]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172C28]"
    >
      <div>
        <div className="flex items-center gap-4">
          {guide.avatarUrl ? (
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#172C28]/10 bg-[#172C28]">
              <SafeImage
                key={guide.avatarUrl}
                src={guide.avatarUrl}
                alt={`Foto pemandu ${guide.fullName}`}
                fallbackTitle={guide.initials}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#172C28] font-display text-lg font-bold tracking-tight text-[#D9A86C]">
              {guide.initials}
            </div>
          )}

          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-bold tracking-tight text-[#172C28]">
              {guide.fullName}
            </h3>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#343C39]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#172C28]" aria-hidden="true" />
              <span>Pemandu Terverifikasi</span>
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#343C39] line-clamp-3">
          {guide.bio ??
            'Pemandu gunung aktif yang telah terverifikasi pada platform MOUNTAIN TRIP.'}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#172C28]/10 pt-4 text-xs">
        <div className="text-[#343C39]">
          <span className="tabular-nums font-semibold text-[#172C28]">
            {guide.experienceYears !== null
              ? `${guide.experienceYears} th pengalaman`
              : 'Pengalaman terverifikasi'}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 font-semibold text-[#172C28] whitespace-nowrap shrink-0">
          Profil
          <ArrowUpRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </Link>
  );
}
