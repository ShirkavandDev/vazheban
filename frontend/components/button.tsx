type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-medium select-none " +
  "transition-[background-color,border-color,color,transform] duration-(--dur-press) ease-standard " +
  "active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress";

const variants: Record<Variant, string> = {
  primary: "bg-tile text-on-tile hover:bg-[color-mix(in_oklab,var(--tile)_86%,var(--ink))]",
  secondary: "border border-line bg-surface text-ink hover:border-tile",
  ghost: "text-tile hover:bg-tile-soft",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-4",
  lg: "min-h-13 px-6",
};

/** Button classes, also for links that look like buttons. */
export function buttonClass(variant: Variant = "primary", size: Size = "md", className = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${className}`;
}

/** At least 44px tall (Fitts). `loading` keeps the label and width and adds a quiet spinner. */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      aria-hidden="true"
      className="animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
