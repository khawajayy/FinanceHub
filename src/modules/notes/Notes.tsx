import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Hash,
  Lightbulb,
  NotebookPen,
  Orbit,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardHeader, Empty, Segmented, Skeleton, Stat, Tag } from "@/components/ui";
import {
  estimateTokens,
  filterNotes,
  NEXT_IDEA_STAGE,
  noteStats,
  PROMPT_FRAMEWORKS,
  type IdeaStage,
  type Note,
  type NoteAccent,
  type NoteKind,
} from "@/engine/notes-engine";
import { cx, relTime } from "@/lib/format";
import { useNotes } from "@/stores/notes";
import { toast } from "@/stores/ui";
import { PromptForgeModal } from "./PromptForgeModal";

type ViewTab = "all" | "thoughts" | "notes" | "ideas" | "prompts";

const ACCENT_DOT: Record<NoteAccent, string> = {
  cyan: "bg-cyan",
  violet: "bg-violet",
  amber: "bg-amber",
  pos: "bg-pos",
  pink: "bg-pink",
};

const KIND_BADGE: Record<NoteKind, { label: string; cls: string }> = {
  thought: { label: "Thought", cls: "!bg-amber/15 !text-amber" },
  note: { label: "Note", cls: "!bg-cyan/15 !text-cyan" },
  "prompt-seed": { label: "Prompt Seed", cls: "!bg-pos/15 !text-pos" },
};

const STAGE_META: Record<IdeaStage, { label: string; cls: string; sub: string }> = {
  spark: {
    label: "Spark",
    cls: "!bg-amber/15 !text-amber",
    sub: "Fresh, raw ideas attached to notes",
  },
  exploring: {
    label: "Exploring",
    cls: "!bg-cyan/15 !text-cyan",
    sub: "Ideas gaining shape and detail",
  },
  ready: {
    label: "Ready",
    cls: "!bg-pos/15 !text-pos",
    sub: "Sharp ideas ready to weave into prompts",
  },
};

const ACCENTS: NoteAccent[] = ["cyan", "violet", "amber", "pos", "pink"];

export default function Notes() {
  const notes = useNotes((s) => s.notes);
  const loaded = useNotes((s) => s.loaded);
  const addNote = useNotes((s) => s.add);
  const updateNote = useNotes((s) => s.update);
  const removeNote = useNotes((s) => s.remove);
  const restoreNote = useNotes((s) => s.restore);
  const addIdea = useNotes((s) => s.addIdea);
  const cycleIdeaStage = useNotes((s) => s.cycleIdeaStage);
  const toggleIdeaStar = useNotes((s) => s.toggleIdeaStar);
  const removeIdea = useNotes((s) => s.removeIdea);
  const removePrompt = useNotes((s) => s.removePrompt);
  const runAutoOrganize = useNotes((s) => s.runAutoOrganize);
  const acceptAutoOrg = useNotes((s) => s.acceptAutoOrg);

  const [tab, setTab] = useState<ViewTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Quick capture state
  const [captureExpanded, setCaptureExpanded] = useState(false);
  const [captureText, setCaptureText] = useState("");
  const [captureIdea, setCaptureIdea] = useState("");
  const [captureKind, setCaptureKind] = useState<NoteKind>("thought");

  // Editor inline state
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [ideaDraft, setIdeaDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [organizing, setOrganizing] = useState(false);

  // Prompt Forge modal
  const [forgeOpen, setForgeOpen] = useState(false);
  const [forgeIdeas, setForgeIdeas] = useState<string[] | undefined>(undefined);

  const stats = useMemo(() => noteStats(notes), [notes]);

  const filtered = useMemo(
    () =>
      filterNotes(notes, {
        tab: tab === "thoughts" || tab === "notes" ? tab : "all",
        tag: selectedTag,
        query,
      }),
    [notes, tab, selectedTag, query]
  );

  const activeNote: Note | null = useMemo(() => {
    if (selectedId) {
      const found = notes.find((n) => n.id === selectedId);
      if (found) return found;
    }
    return filtered[0] ?? null;
  }, [notes, selectedId, filtered]);

  const topTags = useMemo(() => {
    const map = new Map<string, number>();
    notes.forEach((n) => n.tags.forEach((t) => map.set(t, (map.get(t) ?? 0) + 1)));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [notes]);

  const handleQuickCapture = () => {
    const trimmed = captureText.trim();
    if (!trimmed) return;
    const lines = trimmed.split("\n");
    const first = lines[0].slice(0, 80);
    const rest = lines.slice(1).join("\n").trim();
    const id = addNote({
      title: first,
      content: rest || trimmed,
      kind: captureKind,
      initialIdea: captureIdea.trim() || undefined,
    });
    setSelectedId(id);
    setCaptureText("");
    setCaptureIdea("");
    setCaptureExpanded(false);
    toast("Captured to your notes");
  };

  const handleAutoOrganize = () => {
    setOrganizing(true);
    setTimeout(() => {
      const count = runAutoOrganize();
      setOrganizing(false);
      toast(
        count > 0
          ? `Suggested clusters & tags for ${count} note${count === 1 ? "" : "s"}`
          : "All notes are already organized"
      );
    }, 500);
  };

  const handleDeleteNote = (id: string) => {
    const deleted = removeNote(id);
    if (!deleted) return;
    if (selectedId === id) setSelectedId(null);
    toast("Note deleted", false, {
      label: "Undo",
      onClick: () => {
        restoreNote(deleted);
        setSelectedId(deleted.id);
      },
    });
  };

  const handleAddTag = () => {
    if (!activeNote) return;
    const clean = tagDraft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "");
    if (clean && !activeNote.tags.includes(clean)) {
      updateNote(activeNote.id, { tags: [...activeNote.tags, clean] });
    }
    setTagDraft("");
    setAddingTag(false);
  };

  const handleCopyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast("Prompt copied");
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast("Couldn't copy prompt", true);
    }
  };

  if (!loaded) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-[520px]" />
      </div>
    );
  }

  const allIdeas = notes.flatMap((note) => note.ideas.map((idea) => ({ idea, note })));
  const allPrompts = notes
    .flatMap((note) => note.prompts.map((prompt) => ({ prompt, note })))
    .sort((a, b) => b.prompt.createdAt - a.prompt.createdAt);

  return (
    <div className="space-y-4">
      {/* Top Stats Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="All Notes"
          value={stats.total}
          format={(n) => String(Math.round(n))}
          icon={<NotebookPen size={14} />}
          sub={`${stats.structured} structured · ${stats.promptSeeds} prompt seeds`}
          glow="cyan"
        />
        <Stat
          label="Random Thoughts"
          value={stats.thoughts}
          format={(n) => String(Math.round(n))}
          icon={<Zap size={14} />}
          sub={
            stats.unorganized > 0
              ? `${stats.unorganized} waiting for auto-organize`
              : "All thoughts analyzed"
          }
          glow="violet"
          delay={0.04}
        />
        <Stat
          label="Linked Ideas"
          value={stats.ideas}
          format={(n) => String(Math.round(n))}
          icon={<Lightbulb size={14} />}
          sub={`${stats.readyIdeas} ready to forge`}
          glow="pos"
          delay={0.08}
        />
        <Stat
          label="Forged Prompts"
          value={stats.prompts}
          format={(n) => String(Math.round(n))}
          icon={<Wand2 size={14} />}
          sub="Saved & ready to copy"
          glow="cyan"
          delay={0.12}
        />
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<ViewTab>
          id="notes-view"
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All" },
            { value: "thoughts", label: `Thoughts (${stats.thoughts})` },
            { value: "notes", label: "Notes" },
            { value: "ideas", label: `Ideas (${stats.ideas})` },
            { value: "prompts", label: `Prompts (${stats.prompts})` },
          ]}
        />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            className="btn btn-sm"
            onClick={handleAutoOrganize}
            disabled={organizing}
            title="Preview automatic clustering & tag suggestions"
          >
            <Orbit size={14} className={cx("text-violet", organizing && "animate-spin")} />
            {organizing ? "Scanning…" : "Auto-Organize"}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              const id = addNote({ kind: "note", title: "", content: "" });
              setSelectedId(id);
              if (tab === "ideas" || tab === "prompts") setTab("all");
            }}
          >
            <Plus size={14} /> New Note
          </button>
        </div>
      </div>

      {/* Main View Content */}
      <AnimatePresence mode="wait">
        {tab === "ideas" ? (
          <motion.div
            key="ideas-board"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="grid gap-4 md:grid-cols-3"
          >
            {(["spark", "exploring", "ready"] as IdeaStage[]).map((stage) => {
              const meta = STAGE_META[stage];
              const items = allIdeas.filter((x) => x.idea.stage === stage);
              return (
                <Card key={stage} className="flex flex-col">
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2">
                        <Tag className={meta.cls}>{meta.label}</Tag>
                      </span>
                    }
                    sub={meta.sub}
                    right={<span className="num text-xs text-muted">{items.length}</span>}
                  />
                  <div className="space-y-2.5 p-4">
                    <AnimatePresence mode="popLayout">
                      {items.length === 0 ? (
                        <div className="rounded-xl border border-dashed hairline py-8 text-center text-xs text-muted">
                          No ideas in {meta.label}
                        </div>
                      ) : (
                        items.map(({ idea, note }) => (
                          <motion.div
                            layout
                            key={idea.id}
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.94 }}
                            className="rounded-xl border hairline bg-line/[.03] p-3.5 transition hover:border-cyan/30"
                          >
                            <p className="text-xs leading-relaxed text-ink">{idea.text}</p>
                            <button
                              onClick={() => {
                                setSelectedId(note.id);
                                setTab("all");
                              }}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-cyan hover:underline"
                            >
                              {note.title || "Untitled Note"} <ArrowUpRight size={11} />
                            </button>
                            <div className="mt-2.5 flex items-center justify-between border-t hairline pt-2">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => cycleIdeaStage(note.id, idea.id)}
                                  className="chip !normal-case hover:!bg-cyan/15 hover:!text-cyan"
                                >
                                  → {STAGE_META[NEXT_IDEA_STAGE[stage]].label}
                                </button>
                                <button onClick={() => toggleIdeaStar(note.id, idea.id)}>
                                  <Star
                                    size={13}
                                    className={
                                      idea.starred
                                        ? "fill-amber text-amber"
                                        : "text-muted hover:text-ink"
                                    }
                                  />
                                </button>
                              </div>
                              <button
                                onClick={() => {
                                  setSelectedId(note.id);
                                  setForgeIdeas([idea.id]);
                                  setForgeOpen(true);
                                }}
                                className="chip !normal-case !bg-pos/15 !text-pos hover:brightness-110"
                              >
                                <Wand2 size={10} /> Forge
                              </button>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </Card>
              );
            })}
          </motion.div>
        ) : tab === "prompts" ? (
          <motion.div
            key="prompt-library"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {allPrompts.length === 0 ? (
              <Card>
                <Empty
                  icon={<Wand2 size={24} className="text-cyan" />}
                  title="No forged prompts yet"
                  sub="Open any note and click Convert to Prompt to build and save reusable prompts here."
                  action={
                    <button className="btn btn-primary btn-sm" onClick={() => setTab("all")}>
                      Browse notes
                    </button>
                  }
                />
              </Card>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {allPrompts.map(({ prompt, note }, idx) => {
                  const fw = PROMPT_FRAMEWORKS.find((f) => f.id === prompt.framework);
                  const tokens = estimateTokens(prompt.generatedPrompt);
                  return (
                    <Card key={prompt.id} delay={idx * 0.03} className="flex flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Tag className="!bg-pos/15 !text-pos">{fw?.name ?? prompt.framework}</Tag>
                            <span className="num text-[11px] text-muted">~{tokens} tokens</span>
                            <span className="text-[11px] text-muted">{relTime(prompt.createdAt)}</span>
                          </div>
                          <h3 className="mt-2 font-display text-base font-semibold">{prompt.title}</h3>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleCopyPrompt(prompt.id, prompt.generatedPrompt)}
                          >
                            {copiedId === prompt.id ? <Check size={13} /> : <Copy size={13} />}
                            {copiedId === prompt.id ? "Copied" : "Copy"}
                          </button>
                          <button
                            className="icon-btn hover:!text-neg"
                            onClick={() => removePrompt(note.id, prompt.id)}
                            title="Delete saved prompt"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border hairline bg-bg/60 p-3 font-mono text-[11.5px] leading-relaxed text-muted">
                        {prompt.generatedPrompt}
                      </pre>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <button
                          onClick={() => {
                            setSelectedId(note.id);
                            setTab("all");
                          }}
                          className="inline-flex items-center gap-1 font-medium text-cyan hover:underline"
                        >
                          Source: {note.title || "Untitled Note"} <ArrowUpRight size={12} />
                        </button>
                        <span className="text-muted">
                          {prompt.includedIdeaIds.length} linked idea
                          {prompt.includedIdeaIds.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid gap-4 lg:grid-cols-[340px_1fr]"
          >
            {/* Left Column: Quick Capture + Search + Notes Feed */}
            <div className="space-y-3">
              {/* Quick Thought Capture */}
              <Card className="p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber/15 text-amber">
                    <Zap size={14} />
                  </span>
                  <textarea
                    id="note-quick-add"
                    rows={captureExpanded ? 3 : 1}
                    value={captureText}
                    onFocus={() => setCaptureExpanded(true)}
                    onChange={(e) => setCaptureText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleQuickCapture();
                      } else if (e.key === "Enter" && !e.shiftKey && !captureExpanded) {
                        e.preventDefault();
                        handleQuickCapture();
                      }
                    }}
                    placeholder="Drop a random thought or prompt seed..."
                    className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-muted/60"
                  />
                </div>
                <AnimatePresence>
                  {captureExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 flex items-center gap-2 rounded-xl border hairline bg-line/[.03] px-2.5 py-1.5">
                        <Lightbulb size={13} className="shrink-0 text-amber" />
                        <input
                          value={captureIdea}
                          onChange={(e) => setCaptureIdea(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                              e.preventDefault();
                              handleQuickCapture();
                            }
                          }}
                          placeholder="Optional: attach a linked idea spark..."
                          className="w-full bg-transparent text-xs outline-none placeholder:text-muted/60"
                        />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { id: "thought", label: "Thought", icon: Zap },
                              { id: "note", label: "Note", icon: FileText },
                              { id: "prompt-seed", label: "Seed", icon: Wand2 },
                            ] as const
                          ).map((k) => {
                            const Icon = k.icon;
                            const active = captureKind === k.id;
                            return (
                              <button
                                key={k.id}
                                type="button"
                                onClick={() => setCaptureKind(k.id)}
                                className={cx(
                                  "chip !normal-case cursor-pointer transition",
                                  active && "!bg-cyan/20 !text-cyan ring-1 ring-cyan/30"
                                )}
                              >
                                <Icon size={11} /> {k.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setCaptureExpanded(false);
                              setCaptureText("");
                              setCaptureIdea("");
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={!captureText.trim()}
                            onClick={handleQuickCapture}
                          >
                            <Plus size={13} /> Capture
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>

              {/* Search & Tag Pills */}
              <div className="space-y-2">
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    className="input !py-2 !pl-9 !text-xs"
                    placeholder="Search notes, ideas, or #tags..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                {topTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {topTags.map(([t, count]) => {
                      const active = selectedTag === t;
                      return (
                        <button
                          key={t}
                          onClick={() => setSelectedTag(active ? null : t)}
                          className={cx(
                            "chip !normal-case cursor-pointer transition",
                            active
                              ? "!bg-cyan/20 !text-cyan ring-1 ring-cyan/30"
                              : "hover:text-ink"
                          )}
                        >
                          <Hash size={10} /> {t} <span className="opacity-60">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Animated Note List */}
              <div className="max-h-[640px] space-y-2 overflow-y-auto pr-0.5">
                <AnimatePresence mode="popLayout">
                  {filtered.length === 0 ? (
                    <Card>
                      <Empty
                        icon={<Sparkles size={22} className="text-cyan" />}
                        title="No notes match"
                        sub="Capture a random thought above or clear your filters."
                      />
                    </Card>
                  ) : (
                    filtered.map((n) => {
                      const selected = activeNote?.id === n.id;
                      const kb = KIND_BADGE[n.kind];
                      return (
                        <motion.button
                          layout
                          key={n.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          onClick={() => setSelectedId(n.id)}
                          className={cx(
                            "glass relative w-full overflow-hidden rounded-2xl p-3.5 text-left transition",
                            selected
                              ? "ring-1 ring-cyan/45 bg-cyan/[.06]"
                              : "hover:bg-line/[.05]"
                          )}
                        >
                          <span
                            className={cx(
                              "absolute bottom-3 left-0 top-3 w-[3px] rounded-r-full",
                              ACCENT_DOT[n.accent],
                              selected ? "opacity-100" : "opacity-50"
                            )}
                          />
                          <div className="pl-2">
                            <div className="flex items-center justify-between gap-2">
                              <Tag className={kb.cls}>{kb.label}</Tag>
                              <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
                                {n.autoOrg.status === "suggested" && (
                                  <span className="inline-flex items-center gap-0.5 text-violet">
                                    <Orbit size={11} />
                                  </span>
                                )}
                                {n.pinned && <Pin size={11} className="fill-amber text-amber" />}
                                <span>{relTime(n.updatedAt)}</span>
                              </div>
                            </div>
                            <div className="mt-1.5 line-clamp-1 font-display text-sm font-semibold">
                              {n.title || "Untitled Thought"}
                            </div>
                            <div className="mt-0.5 line-clamp-2 text-xs text-muted">
                              {n.content || "Empty note..."}
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="flex flex-wrap gap-1">
                                {n.tags.slice(0, 3).map((t) => (
                                  <span key={t} className="text-[10.5px] text-muted">
                                    #{t}
                                  </span>
                                ))}
                              </div>
                              <div className="flex items-center gap-2 text-[11px]">
                                {n.ideas.length > 0 && (
                                  <span className="flex items-center gap-0.5 text-amber">
                                    <Lightbulb size={11} /> {n.ideas.length}
                                  </span>
                                )}
                                {n.prompts.length > 0 && (
                                  <span className="flex items-center gap-0.5 text-pos">
                                    <Wand2 size={11} /> {n.prompts.length}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </motion.button>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Right Column: Note Editor + Associated Ideas Dock */}
            {activeNote ? (
              <Card key={activeNote.id} className="flex flex-col overflow-hidden">
                {/* Editor Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b hairline px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <Segmented<NoteKind>
                      id="note-kind"
                      size="sm"
                      value={activeNote.kind}
                      onChange={(k) => updateNote(activeNote.id, { kind: k })}
                      options={[
                        { value: "thought", label: "Thought" },
                        { value: "note", label: "Note" },
                        { value: "prompt-seed", label: "Prompt Seed" },
                      ]}
                    />
                    <div className="flex items-center gap-1.5">
                      {ACCENTS.map((c) => (
                        <button
                          key={c}
                          onClick={() => updateNote(activeNote.id, { accent: c })}
                          title={`Accent: ${c}`}
                          className={cx(
                            "h-3.5 w-3.5 rounded-full transition",
                            ACCENT_DOT[c],
                            activeNote.accent === c
                              ? "scale-110 ring-2 ring-ink/70 ring-offset-2 ring-offset-bg"
                              : "opacity-45 hover:opacity-90"
                          )}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setForgeIdeas(undefined);
                        setForgeOpen(true);
                      }}
                    >
                      <Wand2 size={14} /> Convert to Prompt
                    </button>
                    <button
                      className={cx("icon-btn", activeNote.pinned && "!text-amber")}
                      onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                      title={activeNote.pinned ? "Unpin" : "Pin note"}
                    >
                      <Pin size={15} className={activeNote.pinned ? "fill-amber" : ""} />
                    </button>
                    <button
                      className="icon-btn hover:!text-neg"
                      onClick={() => handleDeleteNote(activeNote.id)}
                      title="Delete note"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Split: Writing Canvas + Ideas/Prompts Side Panel */}
                <div className="grid flex-1 divide-y divide-line/10 xl:grid-cols-[1fr_290px] xl:divide-x xl:divide-y-0">
                  {/* Writing Canvas */}
                  <div className="flex flex-col p-5 sm:p-6">
                    <AnimatePresence>
                      {activeNote.autoOrg.status === "suggested" && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet/30 bg-violet/10 px-3.5 py-2.5 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <Orbit size={14} className="text-violet" />
                            Auto-Organize suggests{" "}
                            <strong className="text-ink">
                              {activeNote.autoOrg.suggestedCluster}
                            </strong>
                            {activeNote.autoOrg.suggestedTags.length > 0 && (
                              <span className="text-muted">
                                ({activeNote.autoOrg.suggestedTags.map((t) => `#${t}`).join(", ")})
                              </span>
                            )}
                          </span>
                          <button
                            className="btn btn-sm !bg-violet !text-bg !border-transparent"
                            onClick={() => {
                              acceptAutoOrg(activeNote.id);
                              toast("Applied cluster & suggested tags");
                            }}
                          >
                            <Check size={12} /> Apply
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <input
                      value={activeNote.title}
                      onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                      placeholder="Give this thought a title..."
                      className="w-full bg-transparent font-display text-2xl font-bold tracking-tight outline-none placeholder:text-muted/40"
                    />

                    {/* Cluster & Tags */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {activeNote.autoOrg.status === "organized" &&
                        activeNote.autoOrg.suggestedCluster && (
                          <Tag className="!bg-violet/15 !text-violet !normal-case">
                            <Orbit size={11} /> {activeNote.autoOrg.suggestedCluster}
                          </Tag>
                        )}
                      {activeNote.tags.map((t) => (
                        <span key={t} className="chip !normal-case">
                          <Hash size={10} /> {t}
                          <button
                            onClick={() =>
                              updateNote(activeNote.id, {
                                tags: activeNote.tags.filter((x) => x !== t),
                              })
                            }
                            className="ml-0.5 opacity-60 hover:text-neg hover:opacity-100"
                          >
                            <X size={10} />
                          </button>
                        </span>
                      ))}
                      {addingTag ? (
                        <input
                          autoFocus
                          value={tagDraft}
                          onChange={(e) => setTagDraft(e.target.value)}
                          onBlur={handleAddTag}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleAddTag();
                            if (e.key === "Escape") {
                              setTagDraft("");
                              setAddingTag(false);
                            }
                          }}
                          placeholder="tag"
                          className="w-24 rounded-full border border-cyan/40 bg-transparent px-2.5 py-0.5 text-xs outline-none"
                        />
                      ) : (
                        <button
                          onClick={() => setAddingTag(true)}
                          className="chip !normal-case border border-dashed hairline !bg-transparent hover:border-cyan/40 hover:text-ink"
                        >
                          <Plus size={10} /> Add tag
                        </button>
                      )}
                    </div>

                    <textarea
                      value={activeNote.content}
                      onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
                      placeholder="Write freely — messy thoughts, observations, outlines, or rough prompt ideas..."
                      className="mt-5 min-h-[340px] w-full flex-1 resize-none bg-transparent text-sm leading-7 text-ink outline-none placeholder:text-muted/40"
                    />

                    <div className="mt-4 flex items-center justify-between border-t hairline pt-3 text-[11px] text-muted">
                      <span className="num">
                        {activeNote.content.trim()
                          ? activeNote.content.trim().split(/\s+/).length
                          : 0}{" "}
                        words · {activeNote.content.length} chars
                      </span>
                      <span>Synced · {relTime(activeNote.updatedAt)}</span>
                    </div>
                  </div>

                  {/* Right Dock: Associated Ideas + Forged Prompts */}
                  <div className="flex flex-col bg-line/[.015] p-4">
                    <div className="flex items-center justify-between">
                      <span className="label flex items-center gap-1.5">
                        <Lightbulb size={12} className="text-amber" /> Associated Ideas
                      </span>
                      <span className="num text-xs text-muted">{activeNote.ideas.length}</span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5 rounded-xl border hairline bg-line/[.03] px-2.5 py-1.5 focus-within:border-cyan/50">
                      <input
                        value={ideaDraft}
                        onChange={(e) => setIdeaDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && ideaDraft.trim()) {
                            e.preventDefault();
                            addIdea(activeNote.id, ideaDraft);
                            setIdeaDraft("");
                          }
                        }}
                        placeholder="Attach an idea spark..."
                        className="w-full bg-transparent text-xs outline-none placeholder:text-muted/60"
                      />
                      <button
                        disabled={!ideaDraft.trim()}
                        onClick={() => {
                          addIdea(activeNote.id, ideaDraft);
                          setIdeaDraft("");
                        }}
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber text-bg transition hover:brightness-110 disabled:opacity-35"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      <AnimatePresence mode="popLayout">
                        {activeNote.ideas.length === 0 ? (
                          <div className="rounded-xl border border-dashed hairline p-4 text-center text-[11.5px] text-muted">
                            No linked ideas yet. Add sparks above to weave into prompts later.
                          </div>
                        ) : (
                          activeNote.ideas.map((idea) => {
                            const sm = STAGE_META[idea.stage];
                            return (
                              <motion.div
                                layout
                                key={idea.id}
                                initial={{ opacity: 0, scale: 0.94 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.92 }}
                                className="group rounded-xl border hairline bg-line/[.03] p-3 transition hover:border-amber/35"
                              >
                                <p className="text-xs leading-relaxed text-ink">{idea.text}</p>
                                <div className="mt-2 flex items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() => cycleIdeaStage(activeNote.id, idea.id)}
                                      title="Advance stage"
                                      className={cx("chip cursor-pointer", sm.cls)}
                                    >
                                      {sm.label}
                                    </button>
                                    <button onClick={() => toggleIdeaStar(activeNote.id, idea.id)}>
                                      <Star
                                        size={12}
                                        className={
                                          idea.starred
                                            ? "fill-amber text-amber"
                                            : "text-muted opacity-50 hover:opacity-100"
                                        }
                                      />
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                                    <button
                                      onClick={() => {
                                        setForgeIdeas([idea.id]);
                                        setForgeOpen(true);
                                      }}
                                      title="Forge prompt with this idea"
                                      className="icon-btn !h-6 !w-6 !text-cyan"
                                    >
                                      <Wand2 size={12} />
                                    </button>
                                    <button
                                      onClick={() => removeIdea(activeNote.id, idea.id)}
                                      title="Remove idea"
                                      className="icon-btn !h-6 !w-6 hover:!text-neg"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Saved Prompts for this Note */}
                    <div className="mt-5 border-t hairline pt-4">
                      <div className="flex items-center justify-between">
                        <span className="label flex items-center gap-1.5">
                          <Wand2 size={12} className="text-pos" /> Forged Prompts
                        </span>
                        <span className="num text-xs text-muted">{activeNote.prompts.length}</span>
                      </div>
                      {activeNote.prompts.length === 0 ? (
                        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                          Click <strong className="text-cyan">Convert to Prompt</strong> above to
                          turn this note &amp; ideas into a reusable prompt.
                        </p>
                      ) : (
                        <div className="mt-2.5 space-y-2">
                          {activeNote.prompts.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border hairline bg-line/[.03] p-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold">{p.title}</span>
                                <button
                                  onClick={() => handleCopyPrompt(p.id, p.generatedPrompt)}
                                  className="chip !normal-case !bg-pos/15 !text-pos shrink-0 cursor-pointer"
                                >
                                  {copiedId === p.id ? <Check size={10} /> : <Copy size={10} />}
                                  {copiedId === p.id ? "Copied" : "Copy"}
                                </button>
                              </div>
                              <p className="mt-1 line-clamp-2 font-mono text-[10.5px] text-muted">
                                {p.generatedPrompt}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="grid place-items-center">
                <Empty
                  icon={<NotebookPen size={24} className="text-cyan" />}
                  title="Your thinking canvas awaits"
                  sub="Capture a random thought on the left or create your first structured note."
                  action={
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const id = addNote({ kind: "note", title: "", content: "" });
                        setSelectedId(id);
                      }}
                    >
                      <Plus size={14} /> Create First Note
                    </button>
                  }
                />
              </Card>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prompt Forge Modal */}
      <PromptForgeModal
        open={forgeOpen}
        note={activeNote}
        initialIdeaIds={forgeIdeas}
        onClose={() => setForgeOpen(false)}
      />
    </div>
  );
}
