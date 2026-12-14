import type { ReactNode } from "react";

type PageShellProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Reusable contained page wrapper below SiteHeader.
 * Provides consistent max-width, horizontal gutters, and vertical rhythm.
 */
export function PageShell({ children, className = "" }: PageShellProps) {
  return (
    <div className={`mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-6 sm:py-12 ${className}`.trim()}>
      {children}
    </div>
  );
}
