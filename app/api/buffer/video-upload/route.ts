import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { assertOwner, BufferError, errorJson } from "@/lib/buffer";

export const dynamic = "force-dynamic";

// Public bucket, so Buffer can fetch the file by URL.
const PUBLIC_BUCKET = "product-covers";
const ALLOWED: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export async function POST(req: Request) {
  try {
    await assertOwner();

    const body = await req.json().catch(() => null);
    const ext = body && typeof body.contentType === "string" ? ALLOWED[body.contentType] : undefined;
    if (!ext) {
      return NextResponse.json({ error: "Only MP4 or MOV videos are allowed" }, { status: 400 });
    }

    const path = `social/${Date.now()}-${randomUUID()}.${ext}`;
    const bucket = supabaseAdmin.storage.from(PUBLIC_BUCKET);

    const { data, error } = await bucket.createSignedUploadUrl(path);
    if (error || !data) {
      throw new BufferError(error?.message ?? "Could not create upload URL", 500);
    }

    const { data: pub } = bucket.getPublicUrl(path);
    return NextResponse.json({ signedUrl: data.signedUrl, publicUrl: pub.publicUrl });
  } catch (e) {
    return errorJson(e);
  }
}