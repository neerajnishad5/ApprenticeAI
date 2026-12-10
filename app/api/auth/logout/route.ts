import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth/session";

export async function POST() {
  const session = await getAuthSession();
  session.destroy();
  await session.save();
  return NextResponse.json({ success: true });
}
