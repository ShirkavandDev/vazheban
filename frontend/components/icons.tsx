/** 24px line icons drawn for Vazheban. Decorative by default (aria-hidden). */
type IconProps = React.SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const TodayIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M9 3v4M15 3v4" />
    <circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none" />
  </Icon>
);

export const ReviewIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="7" width="14" height="13" rx="2.5" />
    <path d="M7.5 4.5h9" />
    <path d="M9 13.5l2 2 4-4" />
  </Icon>
);

export const WordsIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 6.5C10 5 7.5 4.5 4.5 4.5v14c3 0 5.5.5 7.5 2 2-1.5 4.5-2 7.5-2v-14c-3 0-5.5.5-7.5 2z" />
    <path d="M12 6.5v14" />
  </Icon>
);

/** A forgetting curve with one review: the app's motif, drawn left to right like time. */
export const MemoryIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 5c1.5 4 3 6 6 7V5c1.8 5 4.5 7.5 11 8" />
    <path d="M3.5 19.5h17" />
  </Icon>
);

export const ThemeIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
  </Icon>
);

/** Door with an arrow pointing out; the arrow points to inline-end, mirrored in RTL. */
export const LogoutIcon = (p: IconProps) => (
  <Icon {...p} className={`rtl:-scale-x-100 ${p.className ?? ""}`}>
    <path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" />
    <path d="M10 12h10M16.5 8.5 20 12l-3.5 3.5" />
  </Icon>
);

export const SpeakerIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 9.5v5h3.5l4.5 4v-13l-4.5 4z" />
    <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
  </Icon>
);

export const EyeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

export const EyeOffIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 4l16 16" />
    <path d="M9.9 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.4 7.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 3.9-.9" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Icon>
);

/** Three sliders: settings. */
export const SettingsIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
    <circle cx="9" cy="7" r="2" fill="var(--paper)" />
    <circle cx="15" cy="12" r="2" fill="var(--paper)" />
    <circle cx="8" cy="17" r="2" fill="var(--paper)" />
  </Icon>
);

/** A sheet with a tick and a cross: a self-test. */
export const ExamIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
    <path d="M8.5 9l1.5 1.5 3-3M8.5 15.5l2.5-2.5M11 15.5 8.5 13M14.5 9.5h1.5M14.5 14.5h1.5" />
  </Icon>
);

export const HelpIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.6" />
    <circle cx="12" cy="16.9" r="0.9" fill="currentColor" stroke="none" />
  </Icon>
);

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Icon>
);

export const CheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 12.5l4.2 4.2 8.8-9.4" />
  </Icon>
);

export const CrossIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 7l10 10M17 7 7 17" />
  </Icon>
);

export const SoundOnIcon = SpeakerIcon;

export const SoundOffIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 9.5v5h3.5l4.5 4v-13l-4.5 4z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </Icon>
);

/** Points to inline-end ("next" in reading order), so it is mirrored in RTL. */
export const ChevronIcon = (p: IconProps) => (
  <Icon {...p} className={`rtl:-scale-x-100 ${p.className ?? ""}`}>
    <path d="M9.5 6l6 6-6 6" />
  </Icon>
);
