import { NextResponse } from "next/server";
import { assertOwner, errorJson, getPostAnalytics } from "@/lib/buffer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await assertOwner();
    const postId = new URL(req.url).searchParams.get("postId");
    if (!postId) {
      return NextResponse.json({ error: "postId is required" }, { status: 400 });
    }
    const post = await getPostAnalytics(postId);
    return NextResponse.json({ post });
  } catch (e) {
    return errorJson(e);
  }
}