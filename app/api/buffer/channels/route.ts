import { NextResponse } from "next/server";
import { assertOwner, errorJson, listChannels } from "@/lib/buffer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await assertOwner();
    const channels = await listChannels();
    return NextResponse.json({ channels });
  } catch (e) {
    return errorJson(e);
  }
}