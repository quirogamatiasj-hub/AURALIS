import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base = (p: P) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  width: 20,
  height: 20,
  ...p,
});

export const PlayIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.2-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z" />
  </svg>
);

export const PauseIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
    <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
  </svg>
);

export const NextIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M5 5.6v12.8a.9.9 0 0 0 1.38.76l9.1-6.4a.9.9 0 0 0 0-1.52l-9.1-6.4A.9.9 0 0 0 5 5.6Z" />
    <rect x="17" y="4.6" width="2.4" height="14.8" rx="1.1" />
  </svg>
);

export const PrevIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M19 5.6v12.8a.9.9 0 0 1-1.38.76l-9.1-6.4a.9.9 0 0 1 0-1.52l9.1-6.4A.9.9 0 0 1 19 5.6Z" />
    <rect x="4.6" y="4.6" width="2.4" height="14.8" rx="1.1" />
  </svg>
);

export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20.2s-7.6-4.5-9.1-9.2C1.7 7.3 3.9 4.2 7.1 4.2c2 0 3.6 1.1 4.9 3 1.3-1.9 2.9-3 4.9-3 3.2 0 5.4 3.1 4.2 6.8-1.5 4.7-9.1 9.2-9.1 9.2Z" />
  </svg>
);

export const BookmarkIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)} fill={filled ? "currentColor" : "none"}>
    <path d="M6.5 3.8h11a1 1 0 0 1 1 1v15.4l-6.5-4-6.5 4V4.8a1 1 0 0 1 1-1Z" />
  </svg>
);

export const CommentIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M20.3 12.2c0 3.9-3.7 7-8.3 7-1 0-2-.15-2.9-.42L4 20.6l1.3-3.5C4.2 15.8 3.5 14.1 3.5 12.2c0-3.9 3.8-7 8.5-7s8.3 3.1 8.3 7Z" />
  </svg>
);

export const StarIcon = ({ filled, half, ...p }: P & { filled?: boolean; half?: boolean }) => (
  <svg {...base(p)} fill={filled ? "currentColor" : "none"}>
    {half && (
      <defs>
        <linearGradient id="halfstar">
          <stop offset="50%" stopColor="currentColor" />
          <stop offset="50%" stopColor="transparent" />
        </linearGradient>
      </defs>
    )}
    <path
      fill={half ? "url(#halfstar)" : undefined}
      d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.8-5.1 2.8 1-5.7-4.1-4 5.7-.8L12 3.6Z"
    />
  </svg>
);

export const ShuffleIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 6.5h3.4c1.5 0 2.6.8 3.6 2.2l3.4 5c1 1.4 2.1 2.2 3.6 2.2H21" />
    <path d="M3 17.5h3.4c1.5 0 2.6-.8 3.6-2.2l.8-1.2" />
    <path d="M14.2 8.2l.8-1.1c1-1.4 2.1-2.2 3.6-2.2H21" />
    <path d="m18.6 2.6 2.6 2.3-2.6 2.3M18.6 13.6l2.6 2.3-2.6 2.3" />
  </svg>
);

export const RepeatIcon = ({ one, ...p }: P & { one?: boolean }) => (
  <svg {...base(p)}>
    <path d="M4 9.5V8a3 3 0 0 1 3-3h10.5" />
    <path d="m15 2.5 3 2.5-3 2.5" />
    <path d="M20 14.5V16a3 3 0 0 1-3 3H6.5" />
    <path d="M9 21.5 6 19l3-2.5" />
    {one && <path d="M11.4 13.6V9.9l-1.2.8" strokeWidth={1.4} />}
  </svg>
);

export const VolumeIcon = ({ muted, ...p }: P & { muted?: boolean }) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3l4-3.2v11.4l-4-3.2H4V9.5Z" />
    {muted ? (
      <path d="m15.5 9.5 4 5m0-5-4 5" />
    ) : (
      <>
        <path d="M14.8 8.8a4.5 4.5 0 0 1 0 6.4" />
        <path d="M17.4 6.4a8 8 0 0 1 0 11.2" />
      </>
    )}
  </svg>
);

export const SearchIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="m15.6 15.6 4 4" />
  </svg>
);

export const QueueIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 6.5h11M4 11h11M4 15.5h7" />
    <path d="M17.5 11.5v6.2" />
    <circle cx="16" cy="18" r="1.6" />
    <path d="M17.5 11.5 21 10.6" />
  </svg>
);

export const CloseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const TrashIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4.8 6.6h14.4M9.5 6.6V4.9h5v1.7M6.6 6.6l.9 12.1a1.4 1.4 0 0 0 1.4 1.3h6.2a1.4 1.4 0 0 0 1.4-1.3l.9-12.1" />
    <path d="M10.4 10.3v6M13.6 10.3v6" strokeWidth={1.3} />
  </svg>
);

export const ReplyIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M9.4 6.3 4.5 10.6l4.9 4.3V12c4.6 0 7.6 1.3 9.6 4.2.4-5.3-2.6-8.6-9.6-9.2v-.7Z" />
  </svg>
);

export const ShareIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="17.5" cy="5.8" r="2.6" />
    <circle cx="6.5" cy="12" r="2.6" />
    <circle cx="17.5" cy="18.2" r="2.6" />
    <path d="m8.9 10.8 6.3-3.6M8.9 13.2l6.3 3.6" />
  </svg>
);

export const SpeakerIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="5" y="2.8" width="14" height="18.4" rx="3" />
    <circle cx="12" cy="14.6" r="3.6" />
    <circle cx="12" cy="6.8" r="1.3" />
  </svg>
);

export const BoltIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M13.4 2.6 5.2 13.4h5.3l-.9 8 8.2-10.8h-5.3l.9-8Z" />
  </svg>
);

export const InfoIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M12 11v5.4" />
    <circle cx="12" cy="7.9" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

export const PlusIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5.2v13.6M5.2 12h13.6" />
  </svg>
);

export const CheckIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m4.8 12.6 4.6 4.6 9.8-10.4" />
  </svg>
);

export const UserIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="8.2" r="3.8" />
    <path d="M4.8 20c.9-3.7 3.7-5.6 7.2-5.6s6.3 1.9 7.2 5.6" />
  </svg>
);

export const DownloadIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.6v10.8m0 0 4-4m-4 4-4-4" />
    <path d="M4.6 16.4v2.2a1.8 1.8 0 0 0 1.8 1.8h11.2a1.8 1.8 0 0 0 1.8-1.8v-2.2" />
  </svg>
);

export const WaveIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M2.8 12h2.4l1.8-5.4 2.4 12.2 2.4-16 2.4 19.4 2-9.6 1.6 4h2.4" />
  </svg>
);

export const AndroidIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.4 10.6h13.2v6.6a2 2 0 0 1-2 2H7.4a2 2 0 0 1-2-2v-6.6Z" />
    <path d="M5.4 10.6a6.6 6.6 0 0 1 13.2 0" />
    <path d="m7.2 6.3-1.3-2.1M16.8 6.3l1.3-2.1" />
    <path d="M3.2 11.6v4.8M20.8 11.6v4.8" />
    <circle cx="9.3" cy="9.1" r="0.75" fill="currentColor" stroke="none" />
    <circle cx="14.7" cy="9.1" r="0.75" fill="currentColor" stroke="none" />
  </svg>
);

/** Brand mark: a faceted sound core with radiating waves. */
export const LogoMark = ({ size = 34, ...p }: P & { size?: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} fill="none" {...p}>
    <defs>
      <linearGradient id="auralis-core" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFC24B" />
        <stop offset="55%" stopColor="#FF5A2C" />
        <stop offset="100%" stopColor="#FF2D6F" />
      </linearGradient>
    </defs>
    <path
      d="M24 6.5 32 14l-8 7.6L16 14l8-7.5Z"
      fill="url(#auralis-core)"
      opacity="0.95"
    />
    <path d="M24 21.6 32 29l-8 12.5L16 29l8-7.4Z" fill="url(#auralis-core)" opacity="0.55" />
    <path
      d="M9.5 17.5a18 18 0 0 0 0 13M38.5 17.5a18 18 0 0 1 0 13"
      stroke="#57E6C2"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M4.5 13.5a25 25 0 0 0 0 21M43.5 13.5a25 25 0 0 1 0 21"
      stroke="#FF5A2C"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.6"
    />
  </svg>
);

/** Google "G" (multicolor brand mark). */
export const GoogleIcon = ({ size = 18, ...p }: P & { size?: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" {...p}>
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

/** Apple silhouette (Sign in with Apple). */
export const AppleIcon = ({ size = 18, ...p }: P & { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" {...p}>
    <path d="M16.37 1.43c0 1.14-.42 2.2-1.26 3.03-.9.9-1.98 1.42-3.06 1.35-.03-1.1.42-2.22 1.23-3.03.87-.9 2.07-1.47 3.09-1.35Z" />
    <path d="M20.9 17.06c-.54 1.26-.81 1.83-1.5 2.94-.99 1.54-2.37 3.46-4.09 3.47-1.53.02-1.92-1-4-1-2.08.01-2.51 1.02-4.04 1-1.72-.02-3.03-1.75-4.02-3.29-2.76-4.3-3.05-9.34-1.35-12.02 1.2-1.9 3.15-3 4.98-3 1.87 0 3.04 1.02 4.58 1.02 1.5 0 2.4-1.02 4.56-1.02 1.64 0 3.38.9 4.58 2.44-4.02 2.2-3.37 7.95.3 9.46Z" />
  </svg>
);

/** Fader / mixing desk mark for the sound-quality panel. */
export const FaderIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 3.5v6M6 14.5v6M12 3.5v3M12 11.5v9M18 3.5v9M18 17.5v3" />
    <circle cx="6" cy="12" r="2.2" />
    <circle cx="12" cy="9" r="2.2" />
    <circle cx="18" cy="15" r="2.2" />
  </svg>
);

export const ShieldIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.2 5 5.9v5.4c0 4.2 2.8 7.6 7 9.5 4.2-1.9 7-5.3 7-9.5V5.9l-7-2.7Z" />
    <path d="m9 12 2.2 2.2L15.4 10" />
  </svg>
);
