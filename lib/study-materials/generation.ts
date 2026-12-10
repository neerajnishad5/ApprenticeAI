import type { AITask } from "@/lib/ai/types";
import type { QuizQuestionType, StudyMaterialKind } from "@prisma/client";
import type { StudySource } from "./source-context";
import { formatStudySources } from "./source-context";

const materialInstructions: Record<StudyMaterialKind, string> = {
  SHORT_SUMMARY: "Write a concise summary of the key concepts.",
  DETAILED_SUMMARY: "Write a thorough, well-structured summary of all key concepts.",
  CHAPTER_SUMMARY: "Organize the summary by chapter or major section. Do not invent chapter names.",
  TOPIC_SUMMARY: "Organize the summary by topic and explain the relationship between topics.",
  KEY_TAKEAWAYS: "Present the most important takeaways as a concise, useful list.",
  DEFINITIONS: "Extract and explain important terms and definitions.",
  FORMULAS: "Extract important formulas, define their variables, and explain when they apply. If no formulas are present, state that clearly.",
  REVISION_NOTES: "Create compact revision notes with key facts, relationships, and points to remember.",
  GLOSSARY: "Extract important terms, acronyms, technical terminology, and formulas as glossary entries.",
};

export function studyMaterialTask(kind: StudyMaterialKind): AITask {
  return kind === "GLOSSARY" ? "glossary_generation" : "document_summary";
}

export function buildMaterialPrompt(
  kind: StudyMaterialKind,
  sources: StudySource[],
) {
  return [
    "Create accurate study material using only the supplied document excerpts.",
    materialInstructions[kind],
    "Cite source excerpts in the body with markers like [1]. Do not make up references.",
    "Return only JSON matching the provided schema. Use the supplied source indices.",
    `SOURCE EXCERPTS:\n${formatStudySources(sources)}`,
  ].join("\n\n");
}

export function buildFlashcardPrompt(input: {
  sources: StudySource[];
  count: number;
  topic?: string;
}) {
  return [
    `Create exactly ${input.count} useful question-and-answer flashcards.`,
    input.topic ? `Focus on the topic: ${input.topic}.` : "",
    "Vary question phrasing. Answers should be concise but sufficient to learn the concept.",
    "Assign EASY, MEDIUM, or HARD difficulty. Each card must cite one or more supplied source indices.",
    "Return only JSON matching the provided schema.",
    `SOURCE EXCERPTS:\n${formatStudySources(input.sources)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function buildQuizPrompt(input: {
  sources: StudySource[];
  count: number;
  questionTypes: QuizQuestionType[];
  difficulty: string;
  topic?: string;
}) {
  return [
    `Create exactly ${input.count} quiz questions.`,
    `Use only these question types: ${input.questionTypes.join(", ")}.`,
    `Target difficulty: ${input.difficulty}. For MIXED, balance easy, medium, and hard.`,
    input.topic ? `Focus on the topic: ${input.topic}.` : "",
    "For multiple choice, provide 2-6 options and make correctAnswer exactly one option.",
    "For true/false, correctAnswer must be True or False. Include a useful explanation for every answer.",
    "Assign one or more supplied source indices to every question. Return only JSON matching the provided schema.",
    `SOURCE EXCERPTS:\n${formatStudySources(input.sources)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
