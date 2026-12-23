const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const ShieldIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>
);
export const CameraIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></svg>
);
export const CashIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M6 12h.01M18 12h.01" /></svg>
);
export const IdIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="2" y="5" width="20" height="14" rx="2" /><circle cx="8" cy="11" r="2" /><path d="M5 16c.7-1.6 2-2 3-2s2.3.4 3 2M14 9h5M14 13h4" /></svg>
);
export const BoltIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
);
export const ArrowIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export const GridIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
);
export const CalendarIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
);
/** The car used across Voom: the app's Fleet tab icon. */
export const CarIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 002 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></svg>
);
export const UserIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>
);
export const LogoutIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></svg>
);
export const PlusIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M12 5v14M5 12h14" /></svg>
);

export const BellIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" /></svg>
);
/** A bell crossed by a line: nothing to show. */
export const BellOffIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M13.73 21a2 2 0 01-3.46 0M18.63 13A17.9 17.9 0 0118 8M6.26 6.26A5.9 5.9 0 006 8c0 7-3 9-3 9h14M18 8a6 6 0 00-9.33-5M2 2l20 20" /></svg>
);

export const LockIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
);
export const PhoneIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z" /></svg>
);

export const SunIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
);
export const MoonIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z" /></svg>
);
export const ChevronsLeftIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" /></svg>
);
export const CoinsIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><circle cx="9" cy="9" r="6" /><path d="M15 6.3A6 6 0 0121 12a6 6 0 01-8 5.6M9 6.5v5M7 8.5h3" /></svg>
);
export const ReceiptIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6" /></svg>
);
export const DownloadIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M12 3v12M7 11l5 5 5-5" /><path d="M5 20h14" /></svg>
);
export const CopyIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15V6a2 2 0 012-2h9" /></svg>
);
export const UndoIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></svg>
);
const STAR = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

/** A star: empty, filled, or filled on its first half only (mirrored in right-to-left languages, where stars run the other way). */
export const StarIcon = ({ className = "", filled = false, half = false }: { className?: string; filled?: boolean; half?: boolean }) => (
  <svg {...base} fill="none" className={`${className} ${half ? "rtl:scale-x-[-1]" : ""}`} aria-hidden>
    {half ? <><defs><clipPath id="star-first-half"><rect x="0" y="0" width="12" height="24" /></clipPath></defs><path d={STAR} fill="currentColor" stroke="none" clipPath="url(#star-first-half)" /></> : null}
    <path d={STAR} fill={filled ? "currentColor" : "none"} />
  </svg>
);

export const PinIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M12 21s7-5.7 7-11a7 7 0 10-14 0c0 5.3 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
);
export const CheckIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.4} className={className} aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
);
export const ChevronDownIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M6 9l6 6 6-6" /></svg>
);

export const ChevronLeftIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
);
export const ChevronRightIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M9 18l6-6-6-6" /></svg>
);
export const CloseIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const ExpandIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2} className={className} aria-hidden><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
);

export const PanelIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>
);

export const ImageIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-8 9" /></svg>
);
export const MinusIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} strokeWidth={2.2} className={className} aria-hidden><path d="M5 12h14" /></svg>
);

export const GlobeIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
);

/** A car key: the renter's side of sign-up, as in the app. */
export const KeyIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.78 7.78 5.5 5.5 0 017.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" /></svg>
);
/** The car of the Fleet menu with a plus: the agency's side of sign-up, as in the app. */
export const CarPlusIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 002 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /><path d="M19 2.5v5M16.5 5h5" /></svg>
);

export const EyeIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const EyeOffIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M17.9 17.9A10.4 10.4 0 0112 19c-6.5 0-10-7-10-7a17.6 17.6 0 014.1-5M9.9 5.2A9.6 9.6 0 0112 5c6.5 0 10 7 10 7a17.7 17.7 0 01-2.2 3.2M14.1 14.1a3 3 0 01-4.2-4.2M3 3l18 18" /></svg>
);
export const HomeIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>
);
export const AlertIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.2h.01" /></svg>
);
export const ExternalIcon = ({ className = "" }: { className?: string }) => (
  <svg {...base} className={className} aria-hidden><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></svg>
);
