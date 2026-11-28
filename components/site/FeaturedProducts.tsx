"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Bi from "@/components/site/Bi";

type Item = {
  id: string;
  title: string;
  slug: string;
  priceUsdt: number;
  coverImage: string;
};

const styles = `
@keyframes fp-up {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}
`;

export default function FeaturedProducts() {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    fetch("/api/store/featured")
      .then((r) => r.json())
      .then((d) => setItems(d.products ?? []))
      .catch(() => setItems([]));
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <section className="relative overflow-hidden bg-[#0B0D13] py-24 text-white" id="store">
      <style>{styles}</style>
      <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[60rem] -translate-x-1/2 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="mb-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-400">
              <Bi en="Store" sv="Butik" />
            </p>
            <h2 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
              <Bi en="Digital products" sv="Digitala produkt" />
            </h2>
            <p className="mt-3 max-w-xl text-white/60">
              <Bi
                en="Templates and tools ready to use. Pay with USDT and download instantly."
                sv="Färdiga mallar och verktyg. Betala med USDT och ladda ner direkt."
              />
            </p>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-2 self-start rounded-full border border-amber-400/40 px-5 py-2.5 text-sm font-medium text-amber-300 transition duration-200 hover:bg-amber-400 hover:text-black sm:self-auto"
          >
            <Bi en="View all" sv="Visa alla" /> →
          </Link>
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <Link
              key={item.id}
              href={`/store/${item.slug}`}
              className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] transition duration-300 hover:-translate-y-2 hover:border-amber-400/40 hover:shadow-[0_20px_60px_-20px_rgba(245,158,11,0.35)]"
              style={{ animation: "fp-up 500ms ease-out backwards", animationDelay: `${i * 80}ms` }}
            >
              <div className="aspect-[16/10] overflow-hidden bg-white/5">
                {item.coverImage ? (
                  <img
                    src={item.coverImage}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-white/30">—</div>
                )}
              </div>
              <div className="p-6">
                <h3 className="line-clamp-2 text-lg font-semibold text-white">{item.title}</h3>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-bold text-amber-400">
                    {item.priceUsdt.toFixed(2)} USDT
                  </span>
                  <span className="text-sm text-white/60 transition duration-200 group-hover:text-amber-300">
                    <Bi en="View →" sv="Visa →" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}