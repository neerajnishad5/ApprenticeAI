"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={signOut}
      className="mt-8 rounded-lg border border-border px-4 py-2 text-sm hover:bg-secondary disabled:opacity-60 hover:cursor-pointer"
    >
      {pending ? "Signing out..." : "Sign out"}
    </button>
  );
}
