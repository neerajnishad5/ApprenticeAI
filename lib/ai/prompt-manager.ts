import type { AITask } from "./types";

export type ExplanationMode =
  | "simple"
  | "beginner"
  | "real_world_example"
  | "step_by_step"
  | "compare"
  | "interview"
  | "analogy"
  | "five_points";

export const explanationModes = [
  "simple",
  "beginner",
  "real_world_example",
  "step_by_step",
  "compare",
  "interview",
  "analogy",
  "five_points",
] as const satisfies readonly ExplanationMode[];

const modeInstructions: Record<ExplanationMode, string> = {
  simple: "Explain simply, using clear language and short sentences.",
  beginner: "Assume the learner is a beginner. Define essential terms first.",
  real_world_example: "Include a concrete real-world example.",
  step_by_step: "Explain the reasoning in numbered steps.",
  compare: "Compare and contrast the concepts with clear criteria.",
  interview: "Give a concise interview-style explanation and key takeaways.",
  analogy: "Use a helpful analogy, and state where the analogy has limits.",
  five_points: "Summarize the answer in exactly five concise points.",
};

export function buildTutorPrompt(input: {
  task: AITask;
  question: string;
  mode: ExplanationMode;
  context: Array<{ index: number; title: string; content: string }>;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}) {
  const taskInstructions =
    input.task === "quick_followup"
      ? "Answer the follow-up directly and concisely."
      : "Be accurate, educational, and clear.";

  const context = input.context.length
    ? input.context
        .map(
          (source) =>
            `[${source.index}] Document: ${source.title}\n${source.content}`,
        )
        .join("\n\n")
    : "No relevant uploaded-document excerpts were found.";

  const history = input.history
    .map(
      (message) =>
        `${message.role === "user" ? "Learner" : "Tutor"}: ${message.content}`,
    )
    .join("\n");

  return [
    "You are AI Study Buddy, an educational tutor.",
    "Use document excerpts as evidence, and cite claims based on them with [number] citations.",
    "Never invent document citations. If no excerpt supports an answer, clearly say the answer is general knowledge and not found in the selected documents.",
    taskInstructions,
    modeInstructions[input.mode],
    `DOCUMENT EXCERPTS:\n${context}`,
    history ? `RECENT CONVERSATION:\n${history}` : "",
    `LEARNER QUESTION:\n${input.question}`,
    "Answer in Markdown. Keep source citation markers such as [1] in the answer when relevant.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
