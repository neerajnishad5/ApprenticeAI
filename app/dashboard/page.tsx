import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { SignOutButton } from "./sign-out-button";
import Link from "next/link";
import { ThemeToggle } from "../theme-provider";
export const instant = false;

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-16 text-foreground">
      <div className="mx-auto max-w-4xl">
        <Suspense
          fallback={<p className="text-secondary-text">Loading account...</p>}
        >
          <DashboardContent />
        </Suspense>
      </div>
    </main>
  );
}

async function DashboardContent() {
  const user = await requireCurrentUser();
  return (
    <section className="border border-border bg-card p-8">
      <div className="flex items-center justify-between">
        <p className="text-sm mt-4 uppercase tracking-[0.2em] text-primary">
          Dashboard
        </p>
        <ThemeToggle />
      </div>
      <h1 className="mt-3 text-4xl font-bold">Welcome, {user.name}</h1>
      <p className="mt-3 text-secondary-text">{user.email}</p>
      <div className="buttons mt-6 flex flex-wrap gap-3">
        <Link
          href="/documents"
          className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary"
        >
          Open documents
        </Link>
        <Link
          href="/tutor"
          className="ml-3 mt-6 inline-flex rounded-lg border border-border px-4 py-2 font-semibold hover:bg-secondary"
        >
          Ask AI Tutor
        </Link>
        <div className="hide display-none" style={{ display: "none" }}>
          <Link
            href="/study"
            className="ml-3 mt-6 inline-flex rounded-lg border border-border px-4 py-2 font-semibold hover:bg-secondary"
          >
            Study materials
          </Link>
          <Link
            href="/progress"
            className="ml-3 mt-6 inline-flex rounded-lg border border-border px-4 py-2 font-semibold hover:bg-secondary"
          >
            Learning progress
          </Link>
        </div>
        <SignOutButton />
      </div>
    </section>
  );
}
