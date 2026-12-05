export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="logo-mark"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="16" fill="#0b6b58" />
      <path
        d="M32 11.5 47.5 17v12.4c0 8.7-6.2 14.8-15.5 17.1-9.3-2.3-15.5-8.4-15.5-17.1V17L32 11.5Z"
        fill="none"
        stroke="#f8f4ea"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M32 24c3.6 3.9 6 7 6 9.9a6 6 0 0 1-12 0c0-2.9 2.4-6 6-9.9Z"
        fill="#f8f4ea"
      />
      <circle cx="41" cy="43.4" r="3" fill="#e9a33c" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <a href="#/" className="logo" aria-label="SokeriShield home">
      <LogoMark />
      <span className="logo-text">
        <span className="logo-name">SokeriShield</span>
        {!compact && <span className="logo-tag">Sick-day protocol</span>}
      </span>
    </a>
  );
}
