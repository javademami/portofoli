"use client";

import { useEffect, useState } from "react";
import Bi from "@/components/site/Bi";

const KEY = "cookie-consent";
const GA_ID = "G-JLJXNC9FWD";

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export default function CookieConsent() {
  const [choice, setChoice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setChoice(localStorage.getItem(KEY));
    } catch {
      setChoice(null);
    }
    setReady(true);
  }, []);

  // Load Google Analytics (gtag.js) only after the visitor accepted.
  useEffect(() => {
    if (choice !== "granted") return;
    if (document.getElementById("ga-script")) return;

    const w = window as GtagWindow;
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag(...args: unknown[]) {
      w.dataLayer!.push(args);
    };
    w.gtag("js", new Date());
    w.gtag("config", GA_ID);

    const s = document.createElement("script");
    s.id = "ga-script";
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(s);
  }, [choice]);

  const save = (value: string) => {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // ignore storage errors
    }
    setChoice(value);
  };

  if (!ready || choice) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#0B0D13]/95 p-5 text-sm text-white shadow-2xl backdrop-blur">
      <p className="text-white/80">
        <Bi
          en="We use Google Analytics to understand how the site is used. Accept to allow it."
          sv="Vi använder Google Analytics för att förstå hur sajten används. Godkänn för att tillåta det."
        />
      </p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={() => save("granted")}
          className="rounded-full bg-amber-400 px-4 py-2 font-medium text-black"
        >
          <Bi en="Accept" sv="Godkänn" />
        </button>
        <button
          type="button"
          onClick={() => save("denied")}
          className="rounded-full border border-white/20 px-4 py-2 text-white/80"
        >
          <Bi en="Decline" sv="Neka" />
        </button>
      </div>
    </div>
  );
}