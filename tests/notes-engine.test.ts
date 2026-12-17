import { describe, expect, it } from "vitest";
import {
  analyzeNoteForAutoOrg,
  buildCompiledPrompt,
  estimateTokens,
  filterNotes,
  noteStats,
  type Note,
} from "@/engine/notes-engine";

const makeNote = (overrides: Partial<Note> = {}): Note => ({
  id: "n1",
  title: "Multi-agent prompt design",
  content: "Explore how to structure system prompts for code review.",
  kind: "prompt-seed",
  accent: "cyan",
  pinned: false,
  tags: ["ai"],
  ideas: [
    { id: "i1", text: "Add security lens", stage: "ready", starred: true, createdAt: 100 },
    { id: "i2", text: "Add perf lens", stage: "spark", starred: false, createdAt: 200 },
  ],
  prompts: [],
  autoOrg: {
    suggestedCluster: null,
    suggestedTags: [],
    confidence: null,
    lastOrganizedAt: null,
    status: "unorganized",
  },
  createdAt: 100,
  updatedAt: 200,
  ...overrides,
});

describe("notes-engine", () => {
  it("compiles a prompt including only selected ideas and optional tags", () => {
    const note = makeNote();
    const compiled = buildCompiledPrompt({
      note,
      frameworkId: "code-spec",
      role: "Staff Engineer",
      tone: "Direct",
      outputFormat: "Markdown",
      constraints: "Keep it concise",
      includedIdeaIds: ["i1"],
      includeTags: true,
    });

    expect(compiled).toContain("Act as a Staff Engineer.");
    expect(compiled).toContain("Multi-agent prompt design");
    expect(compiled).toContain("#ai");
    expect(compiled).toContain("Add security lens ★ [ready]");
    expect(compiled).not.toContain("Add perf lens");
    expect(estimateTokens(compiled)).toBeGreaterThan(20);
  });

  it("analyzes notes for future auto-organization clusters and tags", () => {
    const note = makeNote({ tags: [] });
    const meta = analyzeNoteForAutoOrg(note, 999);
    expect(meta.status).toBe("suggested");
    expect(meta.suggestedCluster).toBe("AI & Prompt Craft");
    expect(meta.suggestedTags).toContain("prompts");
    expect(meta.lastOrganizedAt).toBe(999);
  });

  it("computes note stats and filters by tab, tag, and query", () => {
    const notes = [
      makeNote({ id: "a", kind: "thought", pinned: false, updatedAt: 300, tags: ["random"] }),
      makeNote({ id: "b", kind: "note", pinned: true, updatedAt: 100, tags: ["design"] }),
    ];
    const st = noteStats(notes);
    expect(st.total).toBe(2);
    expect(st.thoughts).toBe(1);
    expect(st.structured).toBe(1);
    expect(st.ideas).toBe(4);
    expect(st.readyIdeas).toBe(2);

    const allSorted = filterNotes(notes, { tab: "all" });
    expect(allSorted[0].id).toBe("b"); // pinned first

    const onlyThoughts = filterNotes(notes, { tab: "thoughts" });
    expect(onlyThoughts.map((n) => n.id)).toEqual(["a"]);

    const byTag = filterNotes(notes, { tag: "design" });
    expect(byTag.map((n) => n.id)).toEqual(["b"]);
  });
});
