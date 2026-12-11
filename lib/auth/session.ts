import "server-only";

import { cookies } from "next/headers";
import { connection } from "next/server";
import { getIronSession, type SessionOptions } from "iron-session";

export type AuthSession = {
  userId?: string;
};

const cookieName = "studybuddy_session";

export function getSessionOptions(): SessionOptions {
  const password = process.env.SESSION_PASSWORD;
  if (!password || password.length < 32) {
    throw new Error("SESSION_PASSWORD must contain at least 32 characters");
  }

  return {
    password,
    cookieName,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  };
}

export async function getAuthSession() {
  await connection();
  const cookieStore = await cookies();
  return getIronSession<AuthSession>(cookieStore, getSessionOptions());
}

