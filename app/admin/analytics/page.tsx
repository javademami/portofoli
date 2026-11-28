"use client";

import { useEffect, useState } from "react";

type Totals = {
  activeUsers?: number;
  newUsers?: number;
  sessions?: number;
  screenPageViews?: number;
  engagementRate?: number;
  averageSessionDuration?: number;
};
type Source = { sessionSourceMedium: string; sessions: number; activeUsers: number };
type Page = { pagePath: string; screenPageViews: number; activeUsers: number };
type Day = { date: string; activeUsers: number };
type Data = { totals: Totals; sources: Source[]; pages: Page[]; daily: Day[] };

const cardClass = "rounded-2xl border border-white/10 bg-white/[0.03] p-5";
const labelClass = "text-xs uppercase tracking-wider text-white/40";

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load analytics");
        setData(json as Data);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const maxDaily = Math.max(1, ...(data?.daily.map((d) => d.activeUsers) ?? [1]));
  const t = data?.totals ?? {};

  const cards = [
    { label: "کاربران فعال", value: t.activeUsers ?? 0 },
    { label: "کاربران جدید", value: t.newUsers ?? 0 },
    { label: "نشست‌ها", value: t.sessions ?? 0 },
    { label: "بازدید صفحه", value: t.screenPageViews ?? 0 },
    { label: "نرخ تعامل", value: `${Math.round((t.engagementRate ?? 0) * 100)}%` },
    { label: "میانگین مدت نشست", value: formatDuration(t.averageSessionDuration ?? 0) },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-white">تحلیل سایت</h1>
        <p className="mt-1 text-sm text-white/50">آمار ۳۰ روز گذشته از Google Analytics</p>
      </div>

      {loading && <p className="text-sm text-white/50">در حال بارگذاری...</p>}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {cards.map((c) => (
              <div key={c.label} className={cardClass}>
                <p className={labelClass}>{c.label}</p>
                <p className="mt-2 text-2xl font-semibold text-white">{c.value}</p>
              </div>
            ))}
          </div>

          <div className={cardClass}>
            <p className={`${labelClass} mb-4`}>کاربران فعال روزانه</p>
            <div className="flex h-40 items-end gap-1">
              {data.daily.map((d) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.activeUsers}`}
                  className="flex-1 rounded-t bg-amber-400/70 transition hover:bg-amber-300"
                  style={{ height: `${(d.activeUsers / maxDaily) * 100}%`, minHeight: "2px" }}
                />
              ))}
            </div>
          </div>

          <div className={`${cardClass} overflow-x-auto`}>
            <p className={`${labelClass} mb-4`}>منابع ترافیک</p>
            <table className="w-full text-sm">
              <thead className="text-right text-white/40">
                <tr>
                  <th className="py-2 font-normal">منبع / مدیوم</th>
                  <th className="py-2 font-normal">نشست</th>
                  <th className="py-2 font-normal">کاربر</th>
                </tr>
              </thead>
              <tbody className="text-white/80">
                {data.sources.map((s) => (
                  <tr key={s.sessionSourceMedium} className="border-t border-white/5">
                    <td className="py-2">{s.sessionSourceMedium}</td>
                    <td className="py-2">{s.sessions}</td>
                    <td className="py-2">{s.activeUsers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={`${cardClass} overflow-x-auto`}>
            <p className={`${labelClass} mb-4`}>پربازدیدترین صفحات</p>
            <table className="w-full text-sm">
              <thead className="text-right text-white/40">
                <tr>
                  <th className="py-2 font-normal">مسیر</th>
                  <th className="py-2 font-normal">بازدید</th>
                  <th className="py-2 font-normal">کاربر</th>
                </tr>
              </thead>
              <tbody className="text-white/80">
                {data.pages.map((p) => (
                  <tr key={p.pagePath} className="border-t border-white/5">
                    <td className="py-2">{p.pagePath}</td>
                    <td className="py-2">{p.screenPageViews}</td>
                    <td className="py-2">{p.activeUsers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}