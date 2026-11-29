"use client";

import type { ReactNode } from "react";
import { useLang } from "@/components/site/LanguageContext";

// Shows the English, Swedish or Persian version depending on the language chosen on the site.
// Persian is optional and falls back to English until it is written.
export default function Bi({ en, sv, fa }: { en: ReactNode; sv: ReactNode; fa?: ReactNode }) {
  const { lang } = useLang();
  if (lang === "sv") return <>{sv}</>;
  if (lang === "fa") return <>{fa ?? en}</>;
  return <>{en}</>;
}
