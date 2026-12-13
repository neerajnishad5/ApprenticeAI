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

The tutor uses Gemini `gemini-3.5-flash-lite` for study explanations &
Groq `openai/gpt-oss-20b` for quick follow-ups by default. Change the
server-side `GEMINI_CHAT_MODEL` or `GROQ_CHAT_MODEL` values if those models
are unavailable for your account.

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the free-tier demo setup, provider
configuration, and its limitations.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
