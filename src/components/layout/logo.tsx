export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="drop-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1747d6" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="13" fill="url(#drop-g)" />
      <path d="M20 7c5.200 6.400 9 11.300 9 16a9 9 0 0 1-18 0c0-4.700 3.800-9.600 9-16Z" fill="#fff" />
      <circle cx="20" cy="23.500" r="3.800" fill="url(#drop-g)" />
    </svg>
  );
}
