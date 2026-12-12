// Icons and drawings. CUP, CHECK and CROSS are the same drawings as in the promo video.

type P = { size?: number; className?: string };

const Svg = ({ size = 24, className, children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const IconLive = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconTable = (p: P) => (
  <Svg {...p}>
    <path d="M4 6h2M10 6h10M4 12h2M10 12h7M4 18h2M10 18h4" />
  </Svg>
);

export const IconBall = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.6l3.6 2.6-1.4 4.2H9.8L8.4 10.2z" fill="currentColor" strokeWidth={1.2} />
    <path d="M12 7.6V3.4M15.6 10.2l4-1.4M14.2 14.4l2.4 3.6M9.8 14.4l-2.4 3.6M8.4 10.2l-4-1.4" strokeWidth={1.6} />
  </Svg>
);

export const IconBack = (p: P) => (
  <Svg {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);

export const IconNext = (p: P) => (
  <Svg {...p}>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);

export const IconPlus = (p: P) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const IconClose = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const IconDice = (p: P) => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="9" cy="9" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="15" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="9" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="9" cy="15" r="1.3" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconSwap = (p: P) => (
  <Svg {...p}>
    <path d="M7 4L4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7" />
  </Svg>
);

export const IconDownload = (p: P) => (
  <Svg {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </Svg>
);

export const IconUndo = (p: P) => (
  <Svg {...p}>
    <path d="M9 7L5 11l4 4M5 11h9a5 5 0 010 10h-2" />
  </Svg>
);

export const IconInfo = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6M12 7.5v.5" />
  </Svg>
);

export const Check = ({ color = 'currentColor' }: { color?: string }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
    <path d="M27 53l15 15 32-34" fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Cross = ({ color = 'currentColor', w = 13 }: { color?: string; w?: number }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
    <path d="M31 31l38 38M69 31L31 69" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" />
  </svg>
);

export const Cup = ({ fill = 'currentColor', shine = '#FFFFFF', className }: { fill?: string; shine?: string; className?: string }) => (
  <svg viewBox="0 0 400 480" width="100%" height="100%" className={className} aria-hidden="true">
    <g fill={fill}>
      <path d="M70 30h260v95c0 95-58 160-130 160S70 220 70 125z" />
      <rect x="172" y="280" width="56" height="78" rx="6" />
      <rect x="118" y="352" width="164" height="44" rx="10" />
      <rect x="88" y="392" width="224" height="56" rx="12" />
    </g>
    <g fill="none" stroke={fill} strokeWidth="26" strokeLinecap="round">
      <path d="M72 62C14 62 10 170 96 196" />
      <path d="M328 62c58 0 62 108-24 134" />
    </g>
    <path d="M118 70v58c0 50 22 86 52 104" fill="none" stroke={shine} strokeWidth="18" strokeLinecap="round" opacity=".35" />
  </svg>
);

export const IconCup = ({ size = 24, className }: P) => (
  <span className={className} style={{ display: 'block', width: size, height: size, padding: 1 }} aria-hidden="true">
    <Cup />
  </span>
);
