interface TopographicGraphicProps {
  elevationMeters: number | null;
  label: string;
  province: string | null;
}

export function TopographicGraphic({
  elevationMeters,
  label,
  province,
}: TopographicGraphicProps) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#172C28] p-6 text-[#F5F3ED]">
      <svg
        aria-hidden="true"
        viewBox="0 0 360 220"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d="M-20 180 C60 120, 110 155, 175 95 C235 40, 285 110, 380 75"
          fill="none"
          stroke="#D9A86C"
          strokeWidth="1.2"
        />
        <path
          d="M-20 198 C70 142, 125 172, 185 118 C245 65, 295 128, 380 96"
          fill="none"
          stroke="#D9A86C"
          strokeWidth="0.9"
        />
        <path
          d="M-20 216 C80 165, 138 188, 196 140 C255 92, 305 145, 380 120"
          fill="none"
          stroke="#F5F3ED"
          strokeWidth="0.7"
        />
        <ellipse
          cx="188"
          cy="112"
          rx="46"
          ry="24"
          fill="none"
          stroke="#D9A86C"
          strokeWidth="0.9"
          strokeDasharray="3 4"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-xs text-[#F5F3ED]/75">
        <span>{province || 'Indonesia'}</span>
        <span className="tabular-nums font-medium text-[#D9A86C]">
          {elevationMeters !== null
            ? `${elevationMeters.toLocaleString('id-ID')} mdpl`
            : 'Elevasi -'}
        </span>
      </div>

      <div className="relative z-10 pt-10">
        <p className="font-display text-lg font-semibold tracking-tight text-[#F5F3ED]">
          {label}
        </p>
      </div>
    </div>
  );
}
