interface CardGridSkeletonProps {
  count?: number;
  columnsClassName?: string;
}

export function CardGridSkeleton({
  count = 3,
  columnsClassName = 'grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3',
}: CardGridSkeletonProps) {
  return (
    <div className={`grid ${columnsClassName}`} aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-xl border border-[#172C28]/10 bg-[#FAF9F5]"
        >
          <div className="aspect-[4/3] w-full bg-[#172C28]/10" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/2 rounded bg-[#172C28]/10" />
            <div className="h-5 w-4/5 rounded bg-[#172C28]/12" />
            <div className="h-3 w-2/3 rounded bg-[#172C28]/8" />
            <div className="flex items-center justify-between border-t border-[#172C28]/8 pt-4">
              <div className="h-5 w-1/3 rounded bg-[#172C28]/12" />
              <div className="h-4 w-12 rounded bg-[#172C28]/10" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Memuat detail"
    >
      <div className="space-y-3">
        <div className="h-3 w-40 rounded bg-[#172C28]/10" />
        <div className="h-9 w-2/3 rounded bg-[#172C28]/12" />
        <div className="h-4 w-1/2 rounded bg-[#172C28]/8" />
      </div>
      <div className="aspect-[16/9] max-h-[460px] w-full rounded-xl bg-[#172C28]/10" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="h-28 rounded-xl bg-[#172C28]/8" />
          <div className="h-40 rounded-xl bg-[#172C28]/8" />
        </div>
        <div className="lg:col-span-4">
          <div className="h-64 rounded-xl bg-[#172C28]/10" />
        </div>
      </div>
    </div>
  );
}

export function DashboardTableSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Memuat ringkasan dashboard"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-24 rounded-xl border border-[#172C28]/10 bg-[#FAF9F5] p-5"
          >
            <div className="h-3 w-1/2 rounded bg-[#172C28]/10" />
            <div className="mt-3 h-6 w-1/3 rounded bg-[#172C28]/12" />
          </div>
        ))}
      </div>
      <div className="h-56 rounded-xl border border-[#172C28]/10 bg-[#FAF9F5]" />
    </div>
  );
}
