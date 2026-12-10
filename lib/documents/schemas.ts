import { z } from "zod";

export const textDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional(),
  content: z.string().trim().min(1).max(5_000_000),
  folderId: z.string().cuid().optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  folderId: z.string().cuid().optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const folderSchema = z.object({
  name: z.string().trim().min(1).max(100),
});
