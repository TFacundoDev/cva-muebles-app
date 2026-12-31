import type { ReactNode } from 'react';

const ICONS = {
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  cube: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
    </>
  ),
  home: (
    <>
      <path d="M4 11l8-7 8 7v9H4z" />
      <path d="M10 20v-6h4v6" />
    </>
  ),
  phone: <path d="M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-3z" />,
  up: <path d="M12 16V5M7 10l5-5 5 5M5 20h14" />,
  check: <path d="M5 12l5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  rotate: <path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5" />,
  down: <path d="M6 9l6 6 6-6" />,
  left: <path d="M15 6l-6 6 6 6" />,
  right: <path d="M9 6l6 6-6 6" />,
  leaf: (
    <>
      <path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15" />
      <path d="M5 19c3-5 6-8 10-10" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  photo: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M21 16l-5-5-8 8" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  alert: (
    <>
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v5M12 18v.5" />
    </>
  ),
  heart: (
    <path d="M12 20.5s-7.5-4.7-9.2-9C1.4 8 3.6 4.5 7.2 4.5c2 0 3.7 1.1 4.8 2.8 1.1-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.5 4.4 7-1.7 4.3-9.2 9-9.2 9z" />
  ),
  'heart-filled': (
    <path
      fill="currentColor"
      d="M12 20.5s-7.5-4.7-9.2-9C1.4 8 3.6 4.5 7.2 4.5c2 0 3.7 1.1 4.8 2.8 1.1-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.5 4.4 7-1.7 4.3-9.2 9-9.2 9z"
    />
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  box: (
    <>
      <path d="M4 8h16v12H4z" />
      <path d="M3 4h18v4H3zM10 12h4" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
    </>
  ),
  logout: <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />,
  store: (
    <>
      <path d="M4 10v10h16V10M3 10l2-6h14l2 6z" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  more: (
    <g fill="currentColor">
      <circle cx="5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="19" cy="12" r="1.3" />
    </g>
  ),
  expand: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />,
  star: <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z" />,
  'eye-off': (
    <path d="M4 4l16 16M9.5 5.4A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.3 6.8C3.6 8.7 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  ),
  camera: (
    <>
      <path d="M4 7h3l2-2.5h6L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
} as const;

/** Union of supported SVG icon identifiers in {@link Icon}. */
export type IconName = keyof typeof ICONS;

/** Thin-line icons sharing a consistent stroke. Decorative only: labels sit alongside them. */
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none ${className ?? ''}`}
    >
      {ICONS[name]}
    </svg>
  );
}

/** Section heading: serif title and an optional supporting subtitle below. */
export function SectionTitle({
  eyebrow,
  title,
  subtitle,
  as: Tag = 'h2',
  size = 'md',
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'text-[24px] md:text-[30px]',
    md: 'text-[28px] md:text-[36px]',
    lg: 'text-[34px] md:text-[46px]',
  };
  return (
    <div className="flex flex-col gap-2">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <Tag className={sizes[size]}>{title}</Tag>
      {subtitle && <p className="text-muted">{subtitle}</p>}
    </div>
  );
}

/** Status banner used inside forms and admin panel screens. */
export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'ok'; children: ReactNode }) {
  const styles = {
    info: 'border-line bg-tint text-ink',
    error: 'border-[#e5b3ab] bg-[#f8dad5] text-[#7a1f14]',
    ok: 'border-[#b5d9c1] bg-[#dcefe2] text-[#17502f]',
  };
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-[14px] ${styles[kind]}`}
    >
      <Icon name={kind === 'error' ? 'alert' : kind === 'ok' ? 'check' : 'clock'} size={18} className="mt-0.5" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Loading spinner with an accessible status message. */
export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-[14px] text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-acc" />
      {label}
    </div>
  );
}
