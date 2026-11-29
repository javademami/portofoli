import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { BUCKET, supabaseAdmin } from "@/lib/supabase";

const MAX_FILE_BYTES = 50 * 1024 * 1024;

// Creates a signed upload URL so the browser sends the product file straight to storage,
// bypassing the serverless request body limit.
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { fileName?: string; fileSize?: number } | null;
  const size = Number(body?.fileSize);
  if (!(size > 0) || size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "حجم فایل باید بین ۱ بایت و ۵۰ مگابایت باشد" }, { status: 400 });
  }

  const ext = (String(body?.fileName ?? "").split(".").pop() || "bin").replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 10) || "bin";
  const key = `products/${Date.now()}-${randomUUID()}.${ext}`;

  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(key);
  if (error || !data) {
    return NextResponse.json({ error: "ساخت لینک آپلود ناموفق بود" }, { status: 500 });
  }
  return NextResponse.json({ key, signedUrl: data.signedUrl });
}
