import type { ReactNode } from "react";

// The page follows the site-wide theme (data-theme on <html>) through CSS variables in globals.css.
export default function ProductTheme({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--page)] text-[var(--text)] transition-colors duration-300">
      {children}
    </div>
  );
}