import type { ReactNode } from 'react';

export type IconName =
  | 'shield'
  | 'shieldCheck'
  | 'droplet'
  | 'activity'
  | 'thermometer'
  | 'clock'
  | 'alert'
  | 'check'
  | 'chevronDown'
  | 'chevronRight'
  | 'arrowRight'
  | 'arrowLeft'
  | 'x'
  | 'menu'
  | 'plus'
  | 'trash'
  | 'lock'
  | 'download'
  | 'upload'
  | 'printer'
  | 'copy'
  | 'settings'
  | 'book'
  | 'history'
  | 'phone'
  | 'info'
  | 'sparkles'
  | 'syringe'
  | 'calendar'
  | 'wifiOff'
  | 'refresh'
  | 'trendUp'
  | 'trendDown'
  | 'heart';

const shapes: Record<IconName, ReactNode> = {
  shield: <path d="M12 3.2 19 6v6c0 4.5-2.9 7.7-7 9-4.1-1.3-7-4.5-7-9V6l7-2.8Z" />,
  shieldCheck: (
    <>
      <path d="M12 3.2 19 6v6c0 4.5-2.9 7.7-7 9-4.1-1.3-7-4.5-7-9V6l7-2.8Z" />
      <path d="m9 12 2.1 2.1L15.4 10" />
    </>
  ),
  droplet: <path d="M12 3.2c3.4 3.6 6 6.9 6 10a6 6 0 0 1-12 0c0-3.1 2.6-6.4 6-10Z" />,
  activity: <path d="M3 12h3.8l2.6 7L14 4l2.6 8H21" />,
  thermometer: (
    <>
      <path d="M14 14.6V5a2 2 0 1 0-4 0v9.6a4.2 4.2 0 1 0 4 0Z" />
      <path d="M12 8.5v7.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4V12l3.1 1.9" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 4.3 2.7 18a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.2v4.2" />
      <path d="M12 16.7h.01" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  arrowRight: <path d="M4.5 12h15m-6-6 6 6-6 6" />,
  arrowLeft: <path d="M19.5 12h-15m6-6-6 6 6 6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.2 7l.9 12.1A1.9 1.9 0 0 0 9 21h6a1.9 1.9 0 0 0 1.9-1.9L17.8 7" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <path d="M12 14.7v2" />
    </>
  ),
  download: <path d="M12 3.5v11.7m-4.5-4.5L12 15.2l4.5-4.5M5 20.5h14" />,
  upload: <path d="M12 20.5V8.8m-4.5 4.5L12 8.8l4.5 4.5M5 3.5h14" />,
  printer: (
    <>
      <path d="M7 8V3.6h10V8" />
      <rect x="3.6" y="8" width="16.8" height="8.4" rx="2" />
      <path d="M7 14h10v6.4H7z" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 5.5v-.3a1.7 1.7 0 0 0-1.7-1.7H5.2a1.7 1.7 0 0 0-1.7 1.7v8.6a1.7 1.7 0 0 0 1.7 1.7h.3" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.4 14.2a7.8 7.8 0 0 0 0-4.4l1.7-1.2-1.9-3.2-2 .8a7.7 7.7 0 0 0-3.8-2.2L13 2h-3.9l-.4 2a7.7 7.7 0 0 0-3.8 2.2l-2-.8L1 8.6l1.7 1.2a7.8 7.8 0 0 0 0 4.4L1 15.4l1.9 3.2 2-.8a7.7 7.7 0 0 0 3.8 2.2l.4 2H13l.4-2a7.7 7.7 0 0 0 3.8-2.2l2 .8 1.9-3.2-1.7-1.2Z" />
    </>
  ),
  book: (
    <>
      <path d="M4 4.5h5.2A2.8 2.8 0 0 1 12 7.3v12.2a2.8 2.8 0 0 0-2.8-2.8H4z" />
      <path d="M20 4.5h-5.2A2.8 2.8 0 0 0 12 7.3v12.2a2.8 2.8 0 0 1 2.8-2.8H20z" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
      <path d="M3.5 4v4.5H8" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  phone: <path d="M21.4 16.9v3a2 2 0 0 1-2.2 2 19.7 19.7 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.7 19.7 0 0 1 1.5 4.2 2 2 0 0 1 3.5 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L7.5 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.7 2Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.2" />
      <path d="M12 7.8h.01" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" />
      <path d="m6.5 15.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  syringe: (
    <>
      <path d="m18 2 4 4M17 7l-1.5-1.5M8.5 5.5 18.5 15.5M15 9l-6 6M6 14l4 4M4 20l4-4" />
      <path d="m11 6 7 7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  wifiOff: (
    <>
      <path d="M2.5 8.5a16 16 0 0 1 5-2.2M12 6a15.8 15.8 0 0 1 9.5 2.5M5.5 12a11.7 11.7 0 0 1 3-1.3M15.5 10.7a11.8 11.8 0 0 1 3 1.3M8.8 15.4a6.2 6.2 0 0 1 6.4 0" />
      <path d="M12 19h.01M3 3l18 18" />
    </>
  ),
  refresh: (
    <>
      <path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9L3.5 15.5" />
      <path d="M3.5 12a8.5 8.5 0 0 1 14.6-5.9l2.4 2.4" />
      <path d="M20.5 3.5v5h-5M3.5 20.5v-5h5" />
    </>
  ),
  trendUp: <path d="m3 17 6-6 4 4 8-8m0 0h-5m5 0v5" />,
  trendDown: <path d="m3 7 6 6 4-4 8 8m0 0h-5m5 0v-5" />,
  heart: <path d="M12 20.3S3.8 15.4 3.8 9.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8.2 2.2c0 6-8.2 10.9-8.2 10.9Z" />,
};

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 20, className, strokeWidth = 1.75 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {shapes[name]}
    </svg>
  );
}
