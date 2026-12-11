# ApprenticeAI - An adaptive, document-grounded learning platform

AI-powered adaptive learning platform with authenticated document management,
a document-grounded AI tutor, & generated study materials.

## Technology

- Next.js 16 App Router
- React 19 & TypeScript
- Tailwind CSS
- PostgreSQL 16 with pgvector
- Prisma
- Zod
- Vitest

## Theme

The UI uses shared light & dark color tokens in `app/globals.css`, matching
the warm green palette. Theme choice follows the system preference initially
and can be changed with the in-app toggle; manual choices are stored in the
browser.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

3. Configure `GEMINI_API_KEY` & `GROQ_API_KEY` in `.env`, then start PostgreSQL & Redis:

   ```bash
   docker compose up -d
   ```

4. Generate Prisma Client & apply checked-in migrations:

   ```bash
   npm run db:generate
   npm run db:migrate:deploy
   ```

   Use `npm run db:migrate` when creating a new migration during development;
   Prisma's development flow also requires permission to create a shadow database.

5. In separate terminals, start the application & background workers:

   ```bash
   npm run dev
   ```

   ```bash
   npm run worker:documents
   ```

   ```bash
   npm run worker:study
   ```

Open http://localhost:3000. The database health endpoint is
http://localhost:3000/api/health.

The tutor uses Gemini `gemini-3.5-flash-lite` for study explanations and
Groq `openai/gpt-oss-20b` for quick follow-ups by default. Change the
server-side `GEMINI_CHAT_MODEL` or `GROQ_CHAT_MODEL` values if those models
are unavailable for your account.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Phase scope

Included:

- Next.js & TypeScript foundation
- Strict environment validation
- Prisma/PostgreSQL & pgvector migration setup
- Database health endpoint
- Vitest & lint/typecheck scripts
- Docker Compose for local PostgreSQL

Phase 1 includes:

- Email/password registration & login
- Encrypted, HTTP-only session cookies
- Password hashing with bcrypt
- Protected dashboard route
- User lookup & account-level session isolation
- Zod validation for authentication requests

Phase 2 includes:

- PDF, DOCX, TXT, & direct-text document ingestion
- Secure local original-file storage outside PostgreSQL
- Folder & tag organization
- BullMQ & Redis background processing
- PDF/DOCX text extraction & text normalization
- 1,800-character chunk generation
- Gemini 768-dimension embeddings with pgvector storage
- Processing status, retry, rename/edit, delete, & extracted-text viewer
- User-isolated document APIs & routes

Phase 3 includes:

- Gemini & Groq providers behind a shared typed interface
- Task-based model routing & compatible pre-token streaming fallback
- Zod-validated structured generation
- Bounded retry/timeouts for provider requests & per-user AI rate limiting
- Gemini-embedding/pgvector semantic retrieval scoped to the current user
- Streaming, source-cited tutor conversations persisted in PostgreSQL
- Conversation history, rename/delete, response regeneration, & stop
- Document selection & eight explanation modes
- Markdown rendering with code syntax highlighting
- AI usage tracking (prompt/completion character counts & latency)
- Server-only API keys for both providers

Phase 4 includes:

- AI-generated short/detailed, chapter/topic, takeaway, definition, formula,
  revision-note, & glossary materials with source references
- AI-generated & manual flashcards, editable cards, favorites, & decks
- Configurable quizzes, saved attempts, scoring, answer explanations, and
  attempt review
- User-scoped resource APIs & Prisma persistence
- Redis/BullMQ generation jobs with a separate study worker & job status polling
- AI usage tracking & rate limits for material generation

Phase 4 operational notes:

- Start `npm run worker:study` as well as `npm run worker:documents`; both require
  Redis to be available.
- AI generation controls for summaries, glossaries, generated flashcards, and
  quizzes are temporarily hidden while generation speed is improved. Existing
  resources, manual flashcards, reviews, and quiz attempts remain available.
- Generation uses bounded document context (up to 24 chunks / 36,000 characters)
  or topic-focused semantic retrieval. Each citation links back to its source
  document & includes a short excerpt.
- Quiz edits are owner-scoped, validate the submitted question set, and
  invalidate any in-progress quiz sessions. Correct answers are only returned
  by the authenticated edit endpoint, not the quiz-taking endpoint.
- Open-ended answers that are not exact matches are graded using validated AI
  feedback. Quiz sessions & time limits are enforced by the server.

Phase 5 includes:

- SM-2 flashcard scheduling with Again, Hard, Good, & Easy ratings, review
  history, due/upcoming/completed queues, & persisted card schedules
- Topic mastery aggregates from quiz answers & flashcard reviews; weak-topic
  detection requires at least five evidence events
- Progress dashboard with daily/weekly activity, streaks, quiz accuracy,
  flashcard reviews, topic mastery, & charts
- Evidence-linked study recommendations, with optional AI wording refinement
  that cannot change the actions or source links

Phase 5 operational notes:

- Daily activity & streak calculations use UTC. Recorded study time currently
  comes from quiz sessions & timed flashcard reviews; passive document and
  tutor activity is not included.
- Topic mastery & recommendations use actual quiz/review history. New topics
  remain unclassified until enough evidence is available.

## Architecture rules

- Keep server secrets in environment variables only.
- Keep business logic outside API route handlers & UI components.
- Validate external & AI-produced data with Zod.
- Use Prisma migrations for all database schema changes.
- AI text providers are interchangeable; embeddings use the dedicated Gemini
  embedding model & remain separate from text-provider routing.
