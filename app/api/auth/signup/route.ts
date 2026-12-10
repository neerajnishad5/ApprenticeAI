import { NextResponse } from "next/server";
import { signupSchema } from "@/lib/auth/schemas";
import { registerUser } from "@/lib/auth/user-service";
import { getAuthSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  const parsed = signupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid registration details.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const user = await registerUser(parsed.data);
    const session = await getAuthSession();
    session.userId = user.id;
    await session.save();
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create account.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
