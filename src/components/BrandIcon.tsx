interface BrandIconProps {
  className?: string;
}

/** Original, copyright-free SVG mark for Pendublogs (nib + creative frame). */
export function BrandIcon({ className = 'w-7 h-7' }: BrandIconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="penduBrandGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#18011F" />
          <stop offset="45%" stopColor="#B600A8" />
          <stop offset="78%" stopColor="#7621B0" />
          <stop offset="100%" stopColor="#BE4C00" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#penduBrandGrad)" />
      <rect x="4" y="4" width="56" height="56" rx="16" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2" />
      <path
        d="M32 14L46 31L39 46H25L18 31L32 14Z"
        fill="#0C0C0C"
        fillOpacity="0.7"
        stroke="#FDE68A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M32 14V31" stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="33" r="3.4" fill="#FFFFFF" />
      <path d="M25 46H39" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
