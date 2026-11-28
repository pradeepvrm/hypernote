export function Logo({ size = 18 }: { size?: number }) {
  const id = `logo-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`${id}-a`} x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4f8ef7" />
          <stop offset="1" stopColor="#c05af0" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f5a623" />
          <stop offset="0.5" stopColor="#ef4b6a" />
          <stop offset="1" stopColor="#b44be0" />
        </linearGradient>
      </defs>
      <rect x="5" y="4" width="9" height="24" rx="4" fill={`url(#${id}-a)`} />
      <rect x="18" y="4" width="9" height="24" rx="4" fill={`url(#${id}-b)`} />
    </svg>
  );
}
