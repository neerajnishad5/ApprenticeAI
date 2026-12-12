import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { SignOutButton } from "./sign-out-button";
import Link from "next/link";
import { ThemeToggle } from "../theme-provider";
export const instant = false;

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-12 sm:py-16 text-foreground">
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
    <section className="border border-border bg-card p-6 sm:p-8 md:p-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl sm:text-4xl font-bold">ApprenticeAI</h1>
        <ThemeToggle />
      </div>

      {/* Dashboard Label */}
      <div className="mt-8">
        <p className="text-sm uppercase tracking-[0.2em] text-primary">
          Dashboard
        </p>

        {/* Welcome Section */}
        <div className="mt-4">
          <h2 className="text-3xl sm:text-4xl font-bold">
            Welcome, {user.name}
          </h2>

          <p className="mt-2 text-secondary-text">{user.email}</p>
        </div>
      </div>

      {/* Divider */}
      <div className="my-8 border-t border-border" />

      {/* Navigation Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href="/documents"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            Open documents
          </Link>
          <Link
            href="/tutor"
            className="inline-flex items-center justify-center rounded-lg border border-border px-5 py-2.5 font-semibold transition-colors hover:bg-secondary"
          >
            Ask AI Tutor
          </Link>
        </div>

        {/* Account Actions */}
        <div className="sm:ml-auto">
          <SignOutButton />
        </div>
      </div>

      {/* Additional Navigation */}
      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-secondary-text hidden">
        <Link href="/study" className="transition-colors hover:text-foreground">
          Study materials
        </Link>

        <Link
          href="/progress"
          className="transition-colors hover:text-foreground"
        >
          Learning progress
        </Link>
      </div>
    </section>
  );
}
