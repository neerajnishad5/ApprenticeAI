import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/auth/schemas";
import { authenticateUser } from "@/lib/auth/user-service";
import { getAuthSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid login details." },
      { status: 400 },
    );
  }

  const user = await authenticateUser(parsed.data);
  if (!user) {
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  }

  const session = await getAuthSession();
  session.userId = user.id;
  await session.save();
  return NextResponse.json({ user });
}
