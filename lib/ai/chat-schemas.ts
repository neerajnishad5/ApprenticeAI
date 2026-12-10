import { z } from "zod";
import { explanationModes } from "./prompt-manager";

export const chatRequestSchema = z.object({
  conversationId: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().cuid().optional(),
  ),
  message: z.string().trim().min(1).max(10_000),
  documentIds: z.array(z.string().cuid()).max(20).default([]),
  searchAll: z.boolean().default(true),
  mode: z.enum(explanationModes).default("simple"),
  task: z.enum(["complex_explanation", "quick_followup"]).default("complex_explanation"),
  regenerate: z.boolean().default(false),
});

export const newConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1).max(120),
});
