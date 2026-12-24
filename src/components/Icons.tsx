import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});
const mk = (d: React.ReactNode) => ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    {d}
  </svg>
);

export const I = {
  search: mk(<><circle cx="10.8" cy="10.8" r="6.4" /><path d="m16 16 4.5 4.5" /></>),
  select: mk(<path d="M5 3l14 8-6 1.6L10 19 5 3z" />),
  step: mk(<rect x="3.5" y="6.5" width="17" height="11" rx="2" />),
  decision: mk(<path d="M12 3l9 9-9 9-9-9 9-9z" />),
  startEnd: mk(<rect x="3.5" y="8" width="17" height="8" rx="4" />),
  connect: mk(
    <>
      <circle cx="5.5" cy="18.5" r="2" />
      <circle cx="18.5" cy="5.5" r="2" />
      <path d="M7 17L17 7" />
    </>,
  ),
  note: mk(
    <>
      <path d="M5 4h14v11l-5 5H5z" />
      <path d="M14 20v-5h5" />
    </>,
  ),
  lanes: mk(
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 9.5h18M3 15h18M8 4v16" />
    </>,
  ),
  pan: mk(<path d="M8 13V5.5a1.5 1.5 0 013 0V12m0-1V4.5a1.5 1.5 0 013 0V12m0-6.5a1.5 1.5 0 013 0V13m0-4.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-2a6 6 0 01-5-2.7L4.6 14a1.5 1.5 0 012.4-1.8L8 13.5" />),
  trash: mk(<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />),
  undo: mk(<path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" />),
  redo: mk(<path d="M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3" />),
  share: mk(
    <>
      <path d="M12 15V3M7.5 7.5L12 3l4.5 4.5" />
      <path d="M5 12v7.5h14V12" />
    </>,
  ),
  export: mk(
    <>
      <path d="M12 3v12M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 17.5V20h14v-2.5" />
    </>,
  ),
  close: mk(<path d="M6 6l12 12M18 6L6 18" />),
  plus: mk(<path d="M12 5v14M5 12h14" />),
  minus: mk(<path d="M5 12h14" />),
  fit: mk(<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />),
  layout: mk(
    <>
      <rect x="3" y="4" width="6" height="5" rx="1" />
      <rect x="15" y="4" width="6" height="5" rx="1" />
      <rect x="9" y="15" width="6" height="5" rx="1" />
      <path d="M6 9v3h12V9M12 12v3" />
    </>,
  ),
  list: mk(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />),
  diagram: mk(
    <>
      <rect x="3" y="9" width="6" height="6" rx="1" />
      <rect x="15" y="4" width="6" height="6" rx="1" />
      <rect x="15" y="14" width="6" height="6" rx="1" />
      <path d="M9 12h3m0 0V7h3m-3 5v5h3" />
    </>,
  ),
  panel: mk(
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
    </>,
  ),
  chevron: mk(<path d="M9 6l6 6-6 6" />),
  chevronDown: mk(<path d="M6 9l6 6 6-6" />),
  check: mk(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  info: mk(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>,
  ),
  alert: mk(
    <>
      <path d="M12 4l9 16H3l9-16z" />
      <path d="M12 10v4M12 17h.01" />
    </>,
  ),
  copy: mk(
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3" />
    </>,
  ),
  clock: mk(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>,
  ),
  approval: mk(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l3 3 5-6" />
    </>,
  ),
  doc: mk(
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>,
  ),
  system: mk(
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M8 20h8M12 16v4" />
    </>,
  ),
  external: mk(
    <>
      <path d="M4 20V9l8-5 8 5v11" />
      <path d="M9 20v-6h6v6" />
    </>,
  ),
  activity: mk(<rect x="4" y="6" width="16" height="12" rx="2" />),
  more: mk(
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>,
  ),
  help: mk(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01" />
    </>,
  ),
  menu: mk(<path d="M4 7h16M4 12h16M4 17h16" />),
  duplicate: mk(
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <rect x="4" y="4" width="12" height="12" rx="2" />
    </>,
  ),
  lock: mk(
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>,
  ),
  arrowRight: mk(<path d="M5 12h14M13 6l6 6-6 6" />),
  reset: mk(<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7M4 4v4h4" />),
};

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="26" height="26" rx="8" fill="#28513F" />
      <path d="M7 14h5m0 0V8.5M12 14v5.5M12 8.5h8M12 19.5h8" fill="none" stroke="#E8F1E9" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="7" cy="14" r="2.1" fill="#E8F1E9" />
      <circle cx="20" cy="8.5" r="2.1" fill="#E8F1E9" />
      <circle cx="20" cy="19.5" r="2.1" fill="#E8F1E9" />
    </svg>
  );
}
