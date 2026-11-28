"use client";

import { useEffect, useState } from "react";

// Light mode is applied by setting data-theme="light" on <html>.
// Dark (the default look of the site) is the absence of that attribute.
export default function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    setLight(document.documentElement.dataset.theme === "light");
  }, []);

  const toggle = () => {
    const next = !light;
    setLight(next);
    if (next) document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem("theme", next ? "light" : "dark");
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? "Dark mode" : "Light mode"}
      title={light ? "Dark mode" : "Light mode"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-sm transition hover:border-amber-400 hover:text-amber-400"
    >
      {light ? "☾" : "☀"}
    </button>
  );
}