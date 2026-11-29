import { NextResponse } from "next/server";
import { assertOwner, errorJson, listPosts } from "@/lib/buffer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await assertOwner();
    const posts = await listPosts(["scheduled", "sent"]);
    return NextResponse.json({ posts });
  } catch (e) {
    return errorJson(e);
  }
}
