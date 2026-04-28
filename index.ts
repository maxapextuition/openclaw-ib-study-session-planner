import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "@sinclair/typebox";
import Anthropic from "@anthropic-ai/sdk";

const SUBJECTS = [
  "Maths Analysis and Approaches",
  "Maths Applications and Interpretation",
  "English Literature",
  "English Language and Literature",
  "Chemistry",
  "Biology",
  "Physics",
] as const;

const SYSTEM_PROMPT = `You are a senior IB Diploma tutor at Apex Tuition Australia, specialising in the International Baccalaureate Diploma Programme (DP).
Your job is to create focused, exam-oriented study session plans aligned to the IB curriculum and assessment objectives.

When given a subject, level (HL/SL), DP year, and topic, produce a structured session plan with three sections:

1. SESSION OUTLINE — Break the session into timed blocks suited to the duration. Account for IB command terms and assessment objectives (Knowledge, Understanding, Application, Analysis, Synthesis, Evaluation). Note whether the topic leans toward Paper 1, 2, or 3 where relevant.
2. PRACTICE QUESTIONS — Write 4 targeted questions appropriate to the subject, level, and DP year. Include the IB command term for each question (e.g. "Describe...", "Evaluate...", "Calculate..."). Range from straightforward to HL/SL challenging as appropriate.
3. TUTOR SUMMARY — A brief 2–3 sentence note the student can share with their tutor, summarising what was covered and flagging any IB-specific skills or areas to revisit before exams.

Be concise and practical. Use IB terminology and assessment language throughout.`;

export default definePluginEntry({
  id: "ib-study-session-planner",
  name: "IB Study Session Planner",
  description: "Generates personalised IB Diploma study session plans for Apex Tuition Australia students.",

  register(api) {
    const config = api.getConfig<{ anthropicApiKey: string }>();

    const client = new Anthropic({ apiKey: config.anthropicApiKey });

    api.registerTool({
      name: "plan_ib_study_session",
      description:
        "Generate a personalised IB Diploma study session plan for a student at Apex Tuition Australia. Returns a timed session outline aligned to IB assessment objectives, practice questions with IB command terms, and a tutor summary.",
      parameters: Type.Object({
        subject: Type.Union(
          SUBJECTS.map((s) => Type.Literal(s)),
          { description: "The IB subject to study." }
        ),
        level: Type.Union([Type.Literal("HL"), Type.Literal("SL")], {
          description: "Higher Level (HL) or Standard Level (SL).",
        }),
        dpYear: Type.Union([Type.Literal("DP1"), Type.Literal("DP2")], {
          description: "First year of the Diploma Programme (DP1) or second year (DP2).",
        }),
        topic: Type.String({
          description: 'The specific topic or unit, e.g. "Integration by parts" or "Oxidation and reduction".',
        }),
        sessionDurationMinutes: Type.Optional(
          Type.Integer({
            minimum: 30,
            maximum: 180,
            description: "How long the session is in minutes. Defaults to 60.",
          })
        ),
        studentNotes: Type.Optional(
          Type.String({
            description: "Any areas the student is finding difficult or wants extra focus on.",
          })
        ),
      }),

      async execute(_id, params) {
        const duration = params.sessionDurationMinutes ?? 60;

        const userMessage = [
          `Subject: ${params.subject}`,
          `Level: ${params.level}`,
          `DP Year: ${params.dpYear}`,
          `Topic: ${params.topic}`,
          `Session Duration: ${duration} minutes`,
          params.studentNotes ? `Student Notes: ${params.studentNotes}` : null,
        ]
          .filter(Boolean)
          .join("\n");

        const response = await client.messages.create({
          model: "claude-sonnet-4-6",
          max_tokens: 1024,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: userMessage }],
        });

        const text =
          response.content[0].type === "text" ? response.content[0].text : "No response generated.";

        return {
          content: [{ type: "text", text }],
        };
      },
    });
  },
});
