import "server-only";

import { redirect } from "next/navigation";
import { findUserById } from "@/lib/auth/user-service";
import { getAuthSession } from "@/lib/auth/session";

export async function requireCurrentUser() {
  const session = await getAuthSession();
  if (!session.userId) {
    redirect("/login");
  }

  const user = await findUserById(session.userId);
  if (!user) {
    session.destroy();
    await session.save();
    redirect("/login");
  }

  return user;
}
