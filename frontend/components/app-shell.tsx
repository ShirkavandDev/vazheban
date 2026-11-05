"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useLogout, useMe } from "@/lib/auth";
import { applyTheme } from "@/lib/theme";

import { ExamIcon, HelpIcon, LogoutIcon, MemoryIcon, ReviewIcon, SettingsIcon, TodayIcon, WordsIcon } from "./icons";
import { Logo, LogoMark } from "./logo";
import { ThemeToggle } from "./theme-toggle";

// Hick's law: five destinations at most (the phone tab bar's limit). Guide and settings sit
// with the account controls.
const NAV = [
  { href: "/dashboard", label: "امروز", Icon: TodayIcon },
  { href: "/study", label: "مرور", Icon: ReviewIcon },
  { href: "/words", label: "واژه‌ها", Icon: WordsIcon },
  { href: "/exam", label: "آزمون", Icon: ExamIcon },
  { href: "/memory", label: "حافظه", Icon: MemoryIcon },
] as const;

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Side rail at inline-start on md+, header + bottom tab bar on phones. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const me = useMe();
  const { mutate: logout, isPending: signingOut } = useLogout();

  // The account's theme wins over this browser's, so it follows the user across devices.
  const accountTheme = me.data?.theme;
  useEffect(() => {
    if (accountTheme) applyTheme(accountTheme);
  }, [accountTheme]);

  const logoutButton = (className: string) => (
    <button
      type="button"
      onClick={() => logout()}
      disabled={signingOut}
      aria-label="خروج از حساب"
      title="خروج"
      className={`flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-(--dur-press) hover:bg-tile-soft hover:text-ink ${className}`}
    >
      <LogoutIcon />
    </button>
  );

  const iconLink = (href: string, label: string, Icon: typeof SettingsIcon) => {
    const current = isActive(pathname, href);
    return (
      <Link
        prefetch={false}
        href={href}
        aria-label={label}
        title={label}
        aria-current={current ? "page" : undefined}
        className={`flex size-11 items-center justify-center rounded-full transition-colors duration-(--dur-press) hover:bg-tile-soft hover:text-ink ${
          current ? "bg-tile-soft text-tile" : "text-ink-muted"
        }`}
      >
        <Icon />
      </Link>
    );
  };
  const settingsLink = iconLink("/settings", "تنظیمات", SettingsIcon);
  const guideLink = iconLink("/guide", "راهنما", HelpIcon);

  return (
    <div className="min-h-dvh md:ps-(--rail-width)">
      {/* Desktop rail */}
      <nav
        aria-label="بخش‌های اصلی"
        className="fixed inset-y-0 start-0 z-20 hidden w-(--rail-width) flex-col items-center border-e border-line bg-paper py-5 md:flex"
      >
        <Link prefetch={false} href="/dashboard" aria-label="واژه‌بان، صفحه‌ی امروز" className="mb-8 rounded-full p-2">
          <LogoMark size={32} />
        </Link>
        <ul className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} group="rail" />
          ))}
        </ul>
        <div className="mt-auto flex flex-col items-center gap-1">
          {guideLink}
          {settingsLink}
          <ThemeToggle save />
          {logoutButton("")}
        </div>
      </nav>

      {/* Phone header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur md:hidden">
        <Link prefetch={false} href="/dashboard" aria-label="واژه‌بان، صفحه‌ی امروز" className="flex min-h-11 items-center">
          <Logo size={26} />
        </Link>
        <div className="flex items-center">
          {guideLink}
          {settingsLink}
          <ThemeToggle save />
          {logoutButton("")}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+1.5rem)] md:px-8 md:pt-12 md:pb-16">
        {children}
      </main>

      {/* Phone tab bar, in the thumb zone */}
      <nav
        aria-label="بخش‌های اصلی"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid h-(--tabbar-height) grid-cols-5">
          {NAV.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} group="tabs" />
          ))}
        </ul>
      </nav>
    </div>
  );
}

function NavItem({
  href,
  label,
  Icon,
  active,
  group,
}: (typeof NAV)[number] & { active: boolean; group: "rail" | "tabs" }) {
  const router = useRouter();
  // Prefetch on intent, not on load: eight viewport prefetches competed with the page's own
  // data and pushed mobile LCP out (S9, Lighthouse).
  const prefetch = () => router.prefetch(href);
  return (
    <li className="flex">
      <Link
        prefetch={false}
        onPointerEnter={prefetch}
        onFocus={prefetch}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-control text-caption transition-colors duration-(--dur-ui) ${
          group === "rail" ? "w-18 py-2" : "min-h-11"
        } ${active ? "font-medium text-ink" : "text-ink-muted hover:text-ink"}`}
      >
        <span className="relative flex h-8 w-14 items-center justify-center">
          {active && (
            <motion.span
              layoutId={`nav-pill-${group}`}
              className="absolute inset-0 rounded-full bg-tile-soft"
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            />
          )}
          <Icon className={`relative ${active ? "text-tile" : ""}`} />
        </span>
        {label}
      </Link>
    </li>
  );
}
