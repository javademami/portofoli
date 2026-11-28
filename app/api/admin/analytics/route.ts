import { NextResponse } from "next/server";
import { assertOwner, errorJson } from "@/lib/buffer";
import { runReport, toObjects } from "@/lib/ga4";

export const dynamic = "force-dynamic";

const range = [{ startDate: "30daysAgo", endDate: "today" }];

export async function GET() {
  try {
    await assertOwner();

    const [totalsRes, sourcesRes, pagesRes, dailyRes] = await Promise.all([
      runReport({
        dateRanges: range,
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
        ],
      }),
      runReport({
        dateRanges: range,
        dimensions: [{ name: "sessionSourceMedium" }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 15,
      }),
      runReport({
        dateRanges: range,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      }),
      runReport({
        dateRanges: range,
        dimensions: [{ name: "date" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
    ]);

    const totalsMets = [
      "activeUsers",
      "newUsers",
      "sessions",
      "screenPageViews",
      "engagementRate",
      "averageSessionDuration",
    ];
    const totals = toObjects(totalsRes, [], totalsMets)[0] ?? {};

    return NextResponse.json({
      totals,
      sources: toObjects(sourcesRes, ["sessionSourceMedium"], ["sessions", "activeUsers"]),
      pages: toObjects(pagesRes, ["pagePath"], ["screenPageViews", "activeUsers"]),
      daily: toObjects(dailyRes, ["date"], ["activeUsers"]),
    });
  } catch (e) {
    return errorJson(e);
  }
}