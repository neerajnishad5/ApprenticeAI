import { ThemeToggle } from "./theme-provider";
import { FeatureCard } from "./components/featureCard";
import { Step } from "./components/step";

export default function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />
        <div className="mx-auto flex max-w-5xl flex-col items-center px-6 py-20 text-center sm:py-28">
          <div className="mb-6 flex w-full items-center justify-between">
            <span className="text-3xl font-bold tracking-wide text-muted-foreground">
              ApprenticeAI
            </span>
            <ThemeToggle />
          </div>

          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
            Turn any document into clear explanations
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Upload PDFs, notes, or research papers and ask AI to explain the
            whole thing — or just the part you’re stuck on. Powered by Gemini.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
            <a
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-3.5 text-base font-semibold text-on-primary shadow-lg transition hover:bg-primary-hover hover:cursor-pointer"
            >
              Sign in & get started
            </a>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3.5 text-base font-medium transition hover:bg-muted"
            >
              See how it works
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-6 py-20">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Built for focused learning
          </h2>
          <p className="mt-3 text-muted-foreground">
            Everything you need to go from “I don’t get this” to “got it”
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon={
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                />
              </svg>
            }
            title="Upload any document"
            description="Drop in PDFs, notes, or research papers. ApprenticeAI reads the content so you can start asking questions immediately."
          />
          <FeatureCard
            icon={
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
                />
              </svg>
            }
            title="Ask about the whole doc or a specific part"
            description="Get a high-level summary or zoom in on a paragraph, formula, or concept. The AI stays grounded in your document."
          />
          <FeatureCard
            icon={
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
                />
              </svg>
            }
            title="Powered by Gemini"
            description="Uses Google’s Gemini API for accurate, context-aware explanations so answers stay relevant to what you uploaded."
          />
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              How it works
            </h2>
            <p className="mt-3 text-muted-foreground">
              Three simple steps from document to understanding
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            <Step
              number="01"
              title="Upload"
              description="Select a PDF or document. ApprenticeAI processes the content so it’s ready for questions."
            />
            <Step
              number="02"
              title="Ask"
              description="Request a full explanation or point to a specific section, concept, or paragraph you want clarified."
            />
            <Step
              number="03"
              title="Understand"
              description="Get clear, grounded answers powered by Gemini — written to help you actually learn the material."
            />
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-5xl px-6 py-20">
        <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xl sm:p-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to learn faster?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Sign in, upload a document, & start asking questions in seconds.
          </p>
          <a
            href="/login"
            className="mt-8 inline-flex rounded-xl bg-primary px-6 py-3.5 font-semibold text-on-primary transition hover:bg-primary-hover hover:cursor-pointer"
          >
            Sign in
          </a>
        </div>
      </section>
    </main>
  );
}
