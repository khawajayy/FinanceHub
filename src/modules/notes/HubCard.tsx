import { ArrowRight, Lightbulb, NotebookPen, Plus, Wand2, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardHeader, Tag } from "@/components/ui";
import { filterNotes, noteStats } from "@/engine/notes-engine";
import { relTime } from "@/lib/format";
import { useNotes } from "@/stores/notes";
import { toast } from "@/stores/ui";

export function NotesHubCard({ delay = 0 }: { delay?: number }) {
  const notes = useNotes((s) => s.notes);
  const addNote = useNotes((s) => s.add);
  const [thought, setThought] = useState("");

  const st = useMemo(() => noteStats(notes), [notes]);
  const recent = useMemo(() => filterNotes(notes, {}).slice(0, 4), [notes]);

  const submit = () => {
    const t = thought.trim();
    if (!t) return;
    addNote({ title: t.slice(0, 80), content: t, kind: "thought" });
    setThought("");
    toast("Thought captured");
  };

  return (
    <Card delay={delay}>
      <CardHeader
        title="Notes & Thoughts"
        sub={`${st.thoughts} thoughts · ${st.ideas} ideas · ${st.prompts} prompts`}
        icon={<NotebookPen size={16} />}
        right={
          <Link to="/notes" className="icon-btn">
            <ArrowRight size={16} />
          </Link>
        }
      />
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Zap
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber"
            />
            <input
              className="input !py-2 !pl-9 !text-xs"
              placeholder="Quick capture a random thought..."
              value={thought}
              onChange={(e) => setThought(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
            />
          </div>
          <button
            className="btn btn-primary btn-sm"
            disabled={!thought.trim()}
            onClick={submit}
          >
            <Plus size={14} /> Add
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed hairline py-6 text-center text-xs text-muted">
            No thoughts captured yet — drop one above.
          </div>
        ) : (
          <div className="divide-y divide-line/5 rounded-2xl ring-1 ring-line/5">
            {recent.map((n) => (
              <Link
                key={n.id}
                to="/notes"
                className="flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-line/[.03]"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {n.title || "Untitled Thought"}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted">
                    {n.content || "Empty note"} · {relTime(n.updatedAt)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {n.ideas.length > 0 && (
                    <Tag className="!bg-amber/12 !text-amber">
                      <Lightbulb size={10} /> {n.ideas.length}
                    </Tag>
                  )}
                  {n.prompts.length > 0 && (
                    <Tag className="!bg-pos/12 !text-pos">
                      <Wand2 size={10} /> {n.prompts.length}
                    </Tag>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
