import { motion } from "framer-motion";
import { BookmarkPlus, Check, Copy, Lightbulb, SlidersHorizontal, Sparkles, Wand2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Field, Modal } from "@/components/ui";
import {
  buildCompiledPrompt,
  estimateTokens,
  PROMPT_FRAMEWORKS,
  type Note,
  type PromptFrameworkId,
} from "@/engine/notes-engine";
import { cx } from "@/lib/format";
import { useNotes } from "@/stores/notes";
import { toast } from "@/stores/ui";

export function PromptForgeModal({
  open,
  note,
  initialIdeaIds,
  onClose,
}: {
  open: boolean;
  note: Note | null;
  initialIdeaIds?: string[];
  onClose: () => void;
}) {
  const savePrompt = useNotes((s) => s.savePrompt);
  const [frameworkId, setFrameworkId] = useState<PromptFrameworkId>("system-task");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState(PROMPT_FRAMEWORKS[0].defaultRole);
  const [tone, setTone] = useState(PROMPT_FRAMEWORKS[0].defaultTone);
  const [outputFormat, setOutputFormat] = useState(PROMPT_FRAMEWORKS[0].defaultOutputFormat);
  const [constraints, setConstraints] = useState(PROMPT_FRAMEWORKS[0].defaultConstraints);
  const [customTask, setCustomTask] = useState("");
  const [includedIdeaIds, setIncludedIdeaIds] = useState<string[]>([]);
  const [includeTags, setIncludeTags] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && note) {
      const fw = PROMPT_FRAMEWORKS[0];
      setFrameworkId(fw.id);
      setTitle(`${note.title || "Untitled"} — Prompt`);
      setRole(fw.defaultRole);
      setTone(fw.defaultTone);
      setOutputFormat(fw.defaultOutputFormat);
      setConstraints(fw.defaultConstraints);
      setCustomTask("");
      setIncludedIdeaIds(
        initialIdeaIds && initialIdeaIds.length > 0
          ? initialIdeaIds
          : note.ideas.map((i) => i.id)
      );
      setCopied(false);
    }
  }, [open, note, initialIdeaIds]);

  const selectFramework = (id: PromptFrameworkId) => {
    setFrameworkId(id);
    const fw = PROMPT_FRAMEWORKS.find((f) => f.id === id);
    if (fw) {
      setRole(fw.defaultRole);
      setTone(fw.defaultTone);
      setOutputFormat(fw.defaultOutputFormat);
      setConstraints(fw.defaultConstraints);
    }
  };

  const toggleIdea = (ideaId: string) => {
    setIncludedIdeaIds((prev) =>
      prev.includes(ideaId) ? prev.filter((x) => x !== ideaId) : [...prev, ideaId]
    );
  };

  const compiled = useMemo(() => {
    if (!note) return "";
    return buildCompiledPrompt({
      note,
      frameworkId,
      role,
      tone,
      outputFormat,
      constraints,
      customTask,
      includedIdeaIds,
      includeTags,
    });
  }, [note, frameworkId, role, tone, outputFormat, constraints, customTask, includedIdeaIds, includeTags]);

  const tokens = estimateTokens(compiled);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(compiled);
      setCopied(true);
      toast("Prompt copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn't access clipboard", true);
    }
  };

  const handleSave = () => {
    if (!note) return;
    savePrompt(note.id, {
      title: title.trim() || `${note.title || "Untitled"} Prompt`,
      framework: frameworkId,
      role,
      tone,
      outputFormat,
      constraints,
      includedIdeaIds,
      generatedPrompt: compiled,
    });
    toast("Prompt saved to note & library");
  };

  return (
    <Modal
      open={open && !!note}
      onClose={onClose}
      wide
      icon={<Wand2 size={16} />}
      title={
        <span>
          Prompt Forge{" "}
          <span className="text-xs font-normal text-muted">
            · {note?.title || "Untitled Note"}
          </span>
        </span>
      }
      footer={
        <>
          <span className="num mr-auto text-xs text-muted">
            ~{tokens} tokens · {compiled.length} chars
          </span>
          <button className="btn btn-sm" onClick={handleSave}>
            <BookmarkPlus size={14} /> Save to Library
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied!" : "Copy Prompt"}
          </button>
        </>
      }
    >
      {note && (
        <div className="space-y-5">
          {/* Framework picker */}
          <div>
            <div className="label mb-2 flex items-center gap-1.5">
              <Sparkles size={12} className="text-cyan" /> Prompt Framework
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROMPT_FRAMEWORKS.map((fw) => {
                const active = fw.id === frameworkId;
                return (
                  <motion.button
                    key={fw.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => selectFramework(fw.id)}
                    className={cx(
                      "rounded-xl border p-2.5 text-left transition",
                      active
                        ? "border-cyan/50 bg-cyan/10 ring-1 ring-cyan/30"
                        : "hairline bg-line/[.03] hover:bg-line/[.06]"
                    )}
                  >
                    <div className="text-xs font-semibold">{fw.name}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
                      {fw.tagline}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Associated Ideas */}
          {note.ideas.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="label flex items-center gap-1.5">
                  <Lightbulb size={12} className="text-amber" /> Weave in Associated Ideas (
                  {includedIdeaIds.length}/{note.ideas.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setIncludedIdeaIds(
                      includedIdeaIds.length === note.ideas.length
                        ? []
                        : note.ideas.map((i) => i.id)
                    )
                  }
                  className="text-xs font-medium text-cyan hover:underline"
                >
                  {includedIdeaIds.length === note.ideas.length ? "Deselect all" : "Select all"}
                </button>
              </div>
              <div className="space-y-1.5">
                {note.ideas.map((idea) => {
                  const checked = includedIdeaIds.includes(idea.id);
                  return (
                    <button
                      key={idea.id}
                      type="button"
                      onClick={() => toggleIdea(idea.id)}
                      className={cx(
                        "flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition",
                        checked
                          ? "border-amber/40 bg-amber/10 text-ink"
                          : "hairline bg-line/[.02] text-muted hover:text-ink"
                      )}
                    >
                      <span
                        className={cx(
                          "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border",
                          checked
                            ? "border-amber bg-amber text-bg"
                            : "border-line/20"
                        )}
                      >
                        {checked && <Check size={11} />}
                      </span>
                      <span className="leading-relaxed">{idea.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Parameters */}
          <div className="space-y-3">
            <div className="label flex items-center gap-1.5">
              <SlidersHorizontal size={12} className="text-violet" /> Parameters
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Saved prompt name">
                <input className="input !py-2" value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label="Persona / Role">
                <input className="input !py-2" value={role} onChange={(e) => setRole(e.target.value)} />
              </Field>
              <Field label="Tone">
                <input className="input !py-2" value={tone} onChange={(e) => setTone(e.target.value)} />
              </Field>
              <Field label="Output format">
                <input className="input !py-2" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value)} />
              </Field>
            </div>
            <Field label="Constraints / guardrails">
              <input className="input !py-2" value={constraints} onChange={(e) => setConstraints(e.target.value)} />
            </Field>
            <Field label="Custom task override (optional)">
              <textarea
                rows={2}
                className="input resize-none !py-2"
                placeholder="Leave blank to use the selected framework's task instruction..."
                value={customTask}
                onChange={(e) => setCustomTask(e.target.value)}
              />
            </Field>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={includeTags}
                onChange={(e) => setIncludeTags(e.target.checked)}
                className="accent-cyan"
              />
              Include note tags in prompt context
            </label>
          </div>

          {/* Live Preview */}
          <div>
            <div className="label mb-2">Live Compiled Prompt</div>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-2xl border hairline bg-bg/70 p-4 font-mono text-xs leading-relaxed text-ink">
              {compiled}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}
