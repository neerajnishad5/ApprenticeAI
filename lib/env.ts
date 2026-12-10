import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  SESSION_PASSWORD: z.string().min(32).optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_EMBEDDING_MODEL: z.string().default("text-embedding-004"),
  GEMINI_CHAT_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_CHAT_MODEL: z.string().default("openai/gpt-oss-20b"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6379"),
  LOCAL_STORAGE_PATH: z.string().default(".storage/documents"),
});

export const env = envSchema.parse(process.env);
