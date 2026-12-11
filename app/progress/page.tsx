import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { ProgressDashboard } from "./progress-dashboard";

export const instant = false;

export default function ProgressPage() {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-8">
      <Suspense fallback={<p className="text-secondary-text">Loading your learning progress...</p>}>
        <ProgressContent />
      </Suspense>
    </main>
  );
}

async function ProgressContent() {
  await requireCurrentUser();
  return <ProgressDashboard />;
}
