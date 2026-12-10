import { ThemeToggle } from "./theme-provider";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-foreground">
      <section className="w-full max-w-3xl rounded-3xl border border-border bg-card p-8 shadow-2xl sm:p-12">
        <div className="flex items-center justify-between gap-4">
           <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          ApprenticeAI
        </h1>
          <ThemeToggle />
        </div>
        <a
          href="/login"
          className="mt-8 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-on-primary transition hover:bg-primary-hover hover:cursor-pointer"
        >
          Sign in
        </a>
      </section>
    </main>
  );
}
