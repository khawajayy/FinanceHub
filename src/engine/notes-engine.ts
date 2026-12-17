export type NoteKind = "thought" | "note" | "prompt-seed";
export type IdeaStage = "spark" | "exploring" | "ready";
export type NoteAccent = "cyan" | "violet" | "amber" | "pos" | "pink";

export type PromptFrameworkId =
  | "system-task"
  | "creative-brief"
  | "code-spec"
  | "deep-research"
  | "brainstorm"
  | "custom";

export interface IdeaItem {
  id: string;
  text: string;
  stage: IdeaStage;
  starred: boolean;
  createdAt: number;
}

export interface PromptSnapshot {
  id: string;
  title: string;
  framework: PromptFrameworkId;
  role: string;
  tone: string;
  outputFormat: string;
  constraints: string;
  includedIdeaIds: string[];
  generatedPrompt: string;
  createdAt: number;
}

/**
 * Extensible metadata reserved for future automatic organization
 * (LLM clustering, auto-tagging, semantic linking).
 */
export interface AutoOrgMetadata {
  suggestedCluster: string | null;
  suggestedTags: string[];
  confidence: number | null;
  lastOrganizedAt: number | null;
  status: "unorganized" | "suggested" | "organized";
}

export interface Note {
  id: string;
  title: string;
  content: string;
  kind: NoteKind;
  accent: NoteAccent;
  pinned: boolean;
  tags: string[];
  ideas: IdeaItem[];
  prompts: PromptSnapshot[];
  autoOrg: AutoOrgMetadata;
  createdAt: number;
  updatedAt: number;
}

export interface PromptFramework {
  id: PromptFrameworkId;
  name: string;
  tagline: string;
  defaultRole: string;
  defaultTone: string;
  defaultOutputFormat: string;
  defaultConstraints: string;
  taskInstruction: string;
}

export const PROMPT_FRAMEWORKS: PromptFramework[] = [
  {
    id: "system-task",
    name: "System + Task",
    tagline: "Versatile LLM prompt with clear role, context, and deliverables",
    defaultRole: "Expert Strategist & Thought Partner",
    defaultTone: "Clear, sharp, and structured",
    defaultOutputFormat: "Concise Markdown with headings and bullet points",
    defaultConstraints: "Avoid fluff; prioritize concrete, immediately usable insights.",
    taskInstruction:
      "Analyze the source note and associated ideas above, then produce a clear, actionable synthesis and next steps.",
  },
  {
    id: "creative-brief",
    name: "Creative Brief",
    tagline: "Turn raw notes & sparks into a product, design, or writing brief",
    defaultRole: "Principal Product Designer & Creative Director",
    defaultTone: "Inspiring, vivid, and practical",
    defaultOutputFormat: "Structured Creative Brief (Vision, Audience, Core Experience, Risks)",
    defaultConstraints: "Preserve the original creative spark while grounding it in real user value.",
    taskInstruction:
      "Transform this note and its associated ideas into a cohesive creative brief with concrete concepts and execution details.",
  },
  {
    id: "code-spec",
    name: "Technical Spec",
    tagline: "Convert rough architecture thoughts into an engineering specification",
    defaultRole: "Staff Software Architect",
    defaultTone: "Precise, pragmatic, and technical",
    defaultOutputFormat: "Technical Spec (Architecture, Data Model, APIs, Edge Cases, Plan)",
    defaultConstraints: "Favor clean modularity, type safety, and maintainability.",
    taskInstruction:
      "Convert the note and linked ideas into an implementation-ready technical specification with architecture choices and milestones.",
  },
  {
    id: "deep-research",
    name: "Deep Research",
    tagline: "Generate a rigorous investigation & synthesis prompt",
    defaultRole: "Senior Research Analyst",
    defaultTone: "Objective, thorough, and analytical",
    defaultOutputFormat: "Research Report with hypotheses, evidence, trade-offs, and open questions",
    defaultConstraints: "Distinguish verified facts from hypotheses and highlight blind spots.",
    taskInstruction:
      "Use the note and ideas as a research seed. Explore key angles, counterarguments, frameworks, and high-leverage questions to investigate.",
  },
  {
    id: "brainstorm",
    name: "Idea Expansion",
    tagline: "Multiply a note + sparks into divergent & convergent ideas",
    defaultRole: "Lateral Thinking Facilitator & Innovation Coach",
    defaultTone: "Inventive, bold, and playful yet sharp",
    defaultOutputFormat: "Categorized idea matrix (Quick Wins, Moonshots, Contrarian Angles)",
    defaultConstraints: "Build directly on the included sparks; avoid generic clichés.",
    taskInstruction:
      "Expand on the source note and associated ideas to generate fresh, unexpected directions, then rank the top 3 highest-leverage bets.",
  },
  {
    id: "custom",
    name: "Custom Prompt",
    tagline: "Minimal wrapper around your exact note and selected ideas",
    defaultRole: "Helpful AI Assistant",
    defaultTone: "Natural and direct",
    defaultOutputFormat: "Well-organized response",
    defaultConstraints: "",
    taskInstruction: "Respond thoughtfully to the context and ideas provided above.",
  },
];

export const NEXT_IDEA_STAGE: Record<IdeaStage, IdeaStage> = {
  spark: "exploring",
  exploring: "ready",
  ready: "spark",
};

export interface BuildPromptInput {
  note: Note;
  frameworkId: PromptFrameworkId;
  role: string;
  tone: string;
  outputFormat: string;
  constraints: string;
  customTask?: string;
  includedIdeaIds: string[];
  includeTags: boolean;
}

export function buildCompiledPrompt(input: BuildPromptInput): string {
  const framework =
    PROMPT_FRAMEWORKS.find((f) => f.id === input.frameworkId) ?? PROMPT_FRAMEWORKS[0];
  const selectedIdeas = input.note.ideas.filter((idea) =>
    input.includedIdeaIds.includes(idea.id)
  );

  const sections: string[] = [];

  if (input.role.trim()) {
    sections.push(`# Role\nAct as a ${input.role.trim()}.`);
  }

  const contextLines: string[] = [];
  if (input.note.title.trim()) contextLines.push(`**${input.note.title.trim()}**`);
  if (input.note.content.trim()) contextLines.push(input.note.content.trim());
  if (input.includeTags && input.note.tags.length > 0) {
    contextLines.push(`Tags: ${input.note.tags.map((t) => `#${t}`).join(", ")}`);
  }
  sections.push(
    `# Context & Source Note\n${contextLines.join("\n\n") || "(No note body yet)"}`
  );

  if (selectedIdeas.length > 0) {
    const ideaBullets = selectedIdeas
      .map((idea) => `- ${idea.text}${idea.starred ? " ★" : ""} [${idea.stage}]`)
      .join("\n");
    sections.push(`# Associated Ideas to Incorporate\n${ideaBullets}`);
  }

  const taskText = input.customTask?.trim() || framework.taskInstruction;
  sections.push(`# Task\n${taskText}`);

  const styleLines: string[] = [];
  if (input.tone.trim()) styleLines.push(`- Tone: ${input.tone.trim()}`);
  if (input.outputFormat.trim()) styleLines.push(`- Output Format: ${input.outputFormat.trim()}`);
  if (input.constraints.trim()) styleLines.push(`- Constraints: ${input.constraints.trim()}`);
  if (styleLines.length > 0) {
    sections.push(`# Style & Constraints\n${styleLines.join("\n")}`);
  }

  return sections.join("\n\n");
}

export function estimateTokens(text: string): number {
  if (!text.trim()) return 0;
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

/* ---------- Future-ready Auto-Organize (local heuristic seam) ---------- */
interface ClusterRule {
  cluster: string;
  keywords: string[];
  tags: string[];
}

const CLUSTER_RULES: ClusterRule[] = [
  {
    cluster: "AI & Prompt Craft",
    keywords: ["prompt", "llm", "agent", "ai", "model", "rubric", "gpt", "claude", "gemini"],
    tags: ["ai", "prompts"],
  },
  {
    cluster: "Product & Design",
    keywords: ["design", "ui", "ux", "canvas", "workflow", "interaction", "user", "animation"],
    tags: ["product", "design"],
  },
  {
    cluster: "Engineering & Systems",
    keywords: ["code", "api", "architecture", "database", "spec", "bug", "performance", "typescript", "react"],
    tags: ["engineering", "architecture"],
  },
  {
    cluster: "Finance & Strategy",
    keywords: ["invest", "budget", "expense", "portfolio", "savings", "tax", "stock", "crypto"],
    tags: ["finance", "strategy"],
  },
  {
    cluster: "Learning & Reflections",
    keywords: ["learn", "book", "question", "study", "habit", "focus", "writing", "mind"],
    tags: ["learning", "reflection"],
  },
];

export function analyzeNoteForAutoOrg(note: Note, now = Date.now()): AutoOrgMetadata {
  const haystack = [
    note.title,
    note.content,
    ...note.ideas.map((i) => i.text),
    ...note.tags,
  ]
    .join(" ")
    .toLowerCase();

  let bestCluster = "General Inbox";
  let bestScore = 0;
  let suggestedTags: string[] = [];

  for (const rule of CLUSTER_RULES) {
    const matches = rule.keywords.filter((kw) => haystack.includes(kw));
    if (matches.length > bestScore) {
      bestScore = matches.length;
      bestCluster = rule.cluster;
      suggestedTags = rule.tags.filter((t) => !note.tags.includes(t));
    }
  }

  return {
    suggestedCluster: bestCluster,
    suggestedTags,
    confidence: bestScore > 0 ? Math.min(0.96, 0.65 + bestScore * 0.1) : 0.52,
    lastOrganizedAt: now,
    status: "suggested",
  };
}

export function noteStats(notes: Note[]) {
  let thoughts = 0;
  let structured = 0;
  let promptSeeds = 0;
  let ideas = 0;
  let readyIdeas = 0;
  let prompts = 0;
  let unorganized = 0;

  for (const n of notes) {
    if (n.kind === "thought") thoughts++;
    else if (n.kind === "prompt-seed") promptSeeds++;
    else structured++;
    ideas += n.ideas.length;
    readyIdeas += n.ideas.filter((i) => i.stage === "ready").length;
    prompts += n.prompts.length;
    if (n.autoOrg.status === "unorganized") unorganized++;
  }

  return {
    total: notes.length,
    thoughts,
    structured,
    promptSeeds,
    ideas,
    readyIdeas,
    prompts,
    unorganized,
  };
}

export function filterNotes(
  notes: Note[],
  opts: { tab?: "all" | "thoughts" | "notes"; tag?: string | null; query?: string }
): Note[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  return notes
    .filter((n) => {
      if (opts.tab === "thoughts" && n.kind !== "thought") return false;
      if (opts.tab === "notes" && n.kind === "thought") return false;
      if (opts.tag && !n.tags.includes(opts.tag)) return false;
      if (q) {
        const hit =
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          n.ideas.some((i) => i.text.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
}
