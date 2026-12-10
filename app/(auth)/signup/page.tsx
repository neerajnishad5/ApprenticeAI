"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "../../theme-provider";

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);

    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
      }),
    });
    const data = await response.json();
    setPending(false);

    if (!response.ok) {
      setError(data.error ?? "Unable to create account.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-border bg-card p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Create your account</h1>
          <ThemeToggle />
        </div>
        {error && <p className="mt-4 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
        <label className="mt-6 block text-sm font-medium">Name</label>
        <input name="name" required minLength={2} className="mt-2 w-full rounded-lg border border-border bg-sidebar px-4 py-3" />
        <label className="mt-4 block text-sm font-medium">Email</label>
        <input name="email" type="email" required className="mt-2 w-full rounded-lg border border-border bg-sidebar px-4 py-3" />
        <label className="mt-4 block text-sm font-medium">Password</label>
        <input name="password" type="password" required minLength={8} className="mt-2 w-full rounded-lg border border-border bg-sidebar px-4 py-3" />
        <p className="mt-2 text-xs text-secondary-text">Use at least 8 characters, including a letter and number.</p>
        <button disabled={pending} className="mt-6 w-full rounded-lg bg-primary py-3 font-semibold text-on-primary disabled:opacity-60">
          {pending ? "Creating account..." : "Create account"}
        </button>
        <p className="mt-5 text-center text-sm text-secondary-text">
          Already have an account? <Link className="text-primary hover:cursor-pointer" href="/login">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
