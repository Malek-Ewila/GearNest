"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";

/** Enter compact mode after this scroll offset. */
const SCROLL_IN = 32;
/** Leave compact mode only after scrolling back near the top (prevents flicker). */
const SCROLL_OUT = 8;

const linkBase =
  "whitespace-nowrap text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const THEME_EVENT = "gearnest-theme-change";

function subscribeToTheme(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => window.removeEventListener(THEME_EVENT, onStoreChange);
}

function getThemeSnapshot() {
  return document.documentElement.dataset.theme === "dark";
}

function getServerThemeSnapshot() {
  return false;
}

export function SiteHeader() {
  const { data: session } = authClient.useSession();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  const [scrolled, setScrolled] = useState(false);
  const dark = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);

  if (lastPath !== path) {
    setLastPath(path);
    setOpen(false);
  }

  // Scroll state with hysteresis so the bar does not flicker around the threshold.
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > SCROLL_OUT : y > SCROLL_IN));
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Close the mobile drawer on Escape.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("gearnest-theme", theme);
    } catch {
      // Storage can be unavailable in private browsing; the toggle still works.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const role = (session?.user as { role?: string } | undefined)?.role;
  const dashboardHref = role === "staff" ? "/staff" : "/dashboard";
  const exploreActive = path === "/catalog" || path.startsWith("/catalog/");

  return (
    <header className="sticky top-0 z-50 h-20 w-full px-3 pt-2 sm:px-6 sm:pt-3">
      <div
        data-compact={scrolled ? "true" : undefined}
        className={`glass-nav mx-auto grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 transition-all duration-300 ease-out ${
          scrolled
            ? "h-14 max-w-[760px] rounded-full border border-line px-3 shadow-[var(--shadow-nav)] sm:px-5"
            : "h-16 max-w-[1160px] rounded-2xl border border-transparent px-2 sm:px-4"
        }`}
      >
        {/* Left zone: links on desktop, menu toggle on mobile */}
        <div className="flex min-w-0 items-center justify-self-start">
          <nav className="hidden items-center gap-5 md:flex" aria-label="Main navigation">
            <Link
              href="/catalog"
              aria-current={exploreActive ? "page" : undefined}
              className={`${linkBase} ${
                exploreActive ? "text-brand-text" : "text-muted hover:text-ink"
              }`}
            >
              Explore
            </Link>

            <Link
              href="/#how-it-works"
              className={`${linkBase} text-muted hover:text-ink`}
            >
              How it works
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:hidden"
          >
            {open ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>

        {/* Center zone: fixed grid cell so the brand morph never nudges the side zones */}
        <Link
          href="/"
          aria-label="GearNest home"
          className="justify-self-center rounded-lg px-2 py-1 font-sans text-[20px] leading-none tracking-[-0.04em] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span className="inline-grid place-items-center">
            <span
              aria-hidden="true"
              className={`col-start-1 row-start-1 whitespace-nowrap transition-all duration-300 ease-out ${
                scrolled
                  ? "pointer-events-none -translate-y-1 scale-95 opacity-0 blur-[2px]"
                  : "translate-y-0 scale-100 opacity-100 blur-0"
              }`}
            >
              <span className="font-bold">G</span>
              <span className="font-normal">ear</span>
              <span className="font-bold">N</span>
              <span className="font-normal">est</span>
            </span>
            <span
              aria-hidden="true"
              className={`col-start-1 row-start-1 whitespace-nowrap font-bold tracking-[-0.02em] transition-all duration-300 ease-out ${
                scrolled
                  ? "translate-y-0 scale-100 opacity-100 blur-0"
                  : "pointer-events-none translate-y-1 scale-95 opacity-0 blur-[2px]"
              }`}
            >
              GN
            </span>
          </span>
        </Link>

        {/* Right zone: sign out (desktop), theme toggle, pill Join/Dashboard button */}
        <div className="flex items-center gap-2 justify-self-end sm:gap-2.5">
          {session && (
            <button
              type="button"
              onClick={async () => {
                await authClient.signOut();
                window.location.href = "/";
              }}
              aria-label="Sign out"
              title="Sign out"
              className="hidden size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors duration-200 hover:border-line-danger hover:bg-danger-surface hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:grid"
            >
              <LogOut size={15} />
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
            title={dark ? "Switch to light theme" : "Switch to dark theme"}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-colors duration-200 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {dark ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>

          <Link
            href={session ? dashboardHref : "/sign-up"}
            className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-brand px-4 text-[13px] font-bold text-on-brand transition-colors duration-200 hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {session ? "Dashboard" : "Join"}
          </Link>
        </div>
      </div>

      {/* Mobile drawer: absolutely positioned so opening it never shifts the page */}
      {open && (
        <div
          id="mobile-navigation"
          className="absolute inset-x-3 top-full z-50 mt-1 rounded-2xl border border-line bg-surface/95 p-2 shadow-[var(--shadow-drawer)] backdrop-blur-xl sm:inset-x-6 md:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <Link
              href="/catalog"
              onClick={() => setOpen(false)}
              aria-current={exploreActive ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                exploreActive
                  ? "bg-tint-green text-brand-text"
                  : "text-ink hover:bg-surface-raised"
              }`}
            >
              Explore
            </Link>
            <Link
              href="/#how-it-works"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-xl px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-raised"
            >
              How it works
            </Link>

            {session && (
              <>
                <div className="my-1 h-px bg-line" />

                <Link
                  href={dashboardHref}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-xl px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-raised"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setOpen(false);
                    await authClient.signOut();
                    window.location.href = "/";
                  }}
                  className="flex min-h-11 items-center rounded-xl px-3 text-left text-[14px] font-semibold text-danger transition-colors hover:bg-danger-surface"
                >
                  Sign out
                </button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
