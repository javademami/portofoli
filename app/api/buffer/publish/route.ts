import { NextResponse } from "next/server";
import { assertOwner, errorJson, publishPost, type AssetInput, type ShareMode } from "@/lib/buffer";

export const dynamic = "force-dynamic";

const MODES: ShareMode[] = ["addToQueue", "customScheduled", "shareNext", "shareNow"];
const SCHEDULING = ["automatic", "notification"];

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    await assertOwner();

    const body = await req.json().catch(() => null);
    if (!body || typeof body.channelId !== "string" || typeof body.text !== "string" || !body.text.trim()) {
      return NextResponse.json({ error: "channelId and text are required" }, { status: 400 });
    }

    const mode: ShareMode = body.mode ?? "addToQueue";
    if (!MODES.includes(mode)) {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }
    if (mode === "customScheduled" && typeof body.dueAt !== "string") {
      return NextResponse.json({ error: "dueAt is required for customScheduled" }, { status: 400 });
    }

    const schedulingType: string = body.schedulingType ?? "automatic";
    if (!SCHEDULING.includes(schedulingType)) {
      return NextResponse.json({ error: "Invalid schedulingType" }, { status: 400 });
    }

    const images: unknown[] = Array.isArray(body.images) ? body.images : [];
    const videoUrl: unknown = body.videoUrl || null;

    if (images.length > 0 && videoUrl) {
      return NextResponse.json({ error: "Use images or a video, not both" }, { status: 400 });
    }
    if (images.length > 10) {
      return NextResponse.json({ error: "Maximum 10 images" }, { status: 400 });
    }
    if (!images.every(isHttpUrl)) {
      return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
    }
    if (videoUrl && !isHttpUrl(videoUrl)) {
      return NextResponse.json({ error: "Invalid video URL" }, { status: 400 });
    }

    const altText = body.text.trim().slice(0, 120);
    const assets: AssetInput[] = videoUrl
      ? [{ video: { url: videoUrl as string } }]
      : images.map((url) => ({ image: { url: url as string, metadata: { altText } } }));

    const post = await publishPost({
      channelId: body.channelId,
      text: body.text,
      mode,
      dueAt: typeof body.dueAt === "string" ? body.dueAt : undefined,
      assets,
      schedulingType: schedulingType as "automatic" | "notification",
      metadata: body.metadata,
    });

    return NextResponse.json({ post });
  } catch (e) {
    return errorJson(e);
  }
}