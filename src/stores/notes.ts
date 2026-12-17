import { create } from "zustand";
import { collection, doc, onSnapshot, writeBatch, type Unsubscribe } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEMO, demoNotes } from "@/lib/demo";
import {
  analyzeNoteForAutoOrg,
  NEXT_IDEA_STAGE,
  type AutoOrgMetadata,
  type IdeaItem,
  type IdeaStage,
  type Note,
  type NoteAccent,
  type NoteKind,
  type PromptFrameworkId,
  type PromptSnapshot,
} from "@/engine/notes-engine";
import { toast } from "./ui";

/*
 * Firestore: notes/{uid}/items/{id}
 * Owner-only (see firestore.rules). Changes apply optimistically locally, then sync.
 */

const KINDS: NoteKind[] = ["thought", "note", "prompt-seed"];
const ACCENTS: NoteAccent[] = ["cyan", "violet", "amber", "pos", "pink"];
const STAGES: IdeaStage[] = ["spark", "exploring", "ready"];
const FRAMEWORKS: PromptFrameworkId[] = [
  "system-task",
  "creative-brief",
  "code-spec",
  "deep-research",
  "brainstorm",
  "custom",
];

let unsub: Unsubscribe | null = null;
const newId = () => doc(collection(db, "_ids")).id;
const shortId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;

function cleanAutoOrg(raw: unknown): AutoOrgMetadata {
  if (!raw || typeof raw !== "object") {
    return {
      suggestedCluster: null,
      suggestedTags: [],
      confidence: null,
      lastOrganizedAt: null,
      status: "unorganized",
    };
  }
  const r = raw as Record<string, unknown>;
  const status =
    r.status === "suggested" || r.status === "organized" ? r.status : "unorganized";
  return {
    suggestedCluster: typeof r.suggestedCluster === "string" ? r.suggestedCluster : null,
    suggestedTags: Array.isArray(r.suggestedTags)
      ? r.suggestedTags.filter((t): t is string => typeof t === "string").slice(0, 12)
      : [],
    confidence: typeof r.confidence === "number" ? r.confidence : null,
    lastOrganizedAt: typeof r.lastOrganizedAt === "number" ? r.lastOrganizedAt : null,
    status,
  };
}

function clean(id: string, x: Record<string, unknown>): Note {
  const ideas: IdeaItem[] = Array.isArray(x.ideas)
    ? (x.ideas as Record<string, unknown>[])
        .filter((i) => i && typeof i.text === "string")
        .map((i) => ({
          id: String(i.id || shortId("idea")),
          text: String(i.text).slice(0, 500),
          stage: STAGES.includes(i.stage as IdeaStage) ? (i.stage as IdeaStage) : "spark",
          starred: i.starred === true,
          createdAt: Number(i.createdAt) || 0,
        }))
    : [];

  const prompts: PromptSnapshot[] = Array.isArray(x.prompts)
    ? (x.prompts as Record<string, unknown>[])
        .filter((p) => p && typeof p.generatedPrompt === "string")
        .map((p) => ({
          id: String(p.id || shortId("prm")),
          title: String(p.title ?? "Untitled Prompt").slice(0, 140),
          framework: FRAMEWORKS.includes(p.framework as PromptFrameworkId)
            ? (p.framework as PromptFrameworkId)
            : "system-task",
          role: String(p.role ?? "").slice(0, 200),
          tone: String(p.tone ?? "").slice(0, 140),
          outputFormat: String(p.outputFormat ?? "").slice(0, 240),
          constraints: String(p.constraints ?? "").slice(0, 500),
          includedIdeaIds: Array.isArray(p.includedIdeaIds)
            ? p.includedIdeaIds.filter((s): s is string => typeof s === "string")
            : [],
          generatedPrompt: String(p.generatedPrompt).slice(0, 16000),
          createdAt: Number(p.createdAt) || 0,
        }))
    : [];

  const createdAt = Number(x.createdAt) || Date.now();
  return {
    id,
    title: String(x.title ?? "").slice(0, 200),
    content: typeof x.content === "string" ? x.content.slice(0, 20000) : "",
    kind: KINDS.includes(x.kind as NoteKind) ? (x.kind as NoteKind) : "note",
    accent: ACCENTS.includes(x.accent as NoteAccent) ? (x.accent as NoteAccent) : "cyan",
    pinned: x.pinned === true,
    tags: Array.isArray(x.tags)
      ? x.tags.filter((t): t is string => typeof t === "string").slice(0, 20)
      : [],
    ideas,
    prompts,
    autoOrg: cleanAutoOrg(x.autoOrg),
    createdAt,
    updatedAt: Number(x.updatedAt) || createdAt,
  };
}

export interface AddNoteInput {
  title?: string;
  content?: string;
  kind?: NoteKind;
  accent?: NoteAccent;
  tags?: string[];
  initialIdea?: string;
}

interface NotesState {
  uid: string | null;
  notes: Note[];
  loaded: boolean;
  start: (uid: string) => void;
  stop: () => void;
  add: (input: AddNoteInput) => string;
  update: (id: string, patch: Partial<Omit<Note, "id">>) => void;
  remove: (id: string) => Note | undefined;
  restore: (note: Note) => void;
  addIdea: (noteId: string, text: string) => string | undefined;
  cycleIdeaStage: (noteId: string, ideaId: string) => void;
  toggleIdeaStar: (noteId: string, ideaId: string) => void;
  removeIdea: (noteId: string, ideaId: string) => void;
  savePrompt: (noteId: string, snapshot: Omit<PromptSnapshot, "id" | "createdAt">) => string;
  removePrompt: (noteId: string, promptId: string) => void;
  runAutoOrganize: () => number;
  acceptAutoOrg: (noteId: string) => void;
}

export const useNotes = create<NotesState>((set, get) => {
  function commit(changes: { id: string; data: Note | null }[]) {
    const map = new Map(get().notes.map((n) => [n.id, n]));
    for (const c of changes) {
      if (c.data) map.set(c.id, c.data);
      else map.delete(c.id);
    }
    set({ notes: [...map.values()] });
    const uid = get().uid;
    if (DEMO || !uid) return;
    const batch = writeBatch(db);
    for (const c of changes) {
      const ref = doc(db, "notes", uid, "items", c.id);
      if (c.data) {
        const { id: _id, ...rest } = c.data;
        void _id;
        batch.set(ref, rest);
      } else {
        batch.delete(ref);
      }
    }
    batch.commit().catch((e) => {
      console.error("Note write failed", e);
      toast(
        e?.code === "permission-denied"
          ? "Cloud rejected the note — deploy the latest firestore.rules"
          : "Couldn't save note to the cloud",
        true
      );
    });
  }

  const find = (id: string) => get().notes.find((n) => n.id === id);

  return {
    uid: null,
    notes: [],
    loaded: false,

    start: (uid) => {
      if (get().uid === uid) return;
      get().stop();
      set({ uid, loaded: false });
      if (DEMO) {
        set({ notes: demoNotes(), loaded: true });
        return;
      }
      unsub = onSnapshot(
        collection(db, "notes", uid, "items"),
        (snap) => set({ notes: snap.docs.map((d) => clean(d.id, d.data())), loaded: true }),
        (err) => {
          console.error(err);
          set({ loaded: true });
        }
      );
    },

    stop: () => {
      if (unsub) {
        unsub();
        unsub = null;
      }
      set({ uid: null, notes: [], loaded: false });
    },

    add: (input) => {
      const id = newId();
      const now = Date.now();
      const kind: NoteKind = input.kind ?? "thought";
      const accent: NoteAccent =
        input.accent ??
        (kind === "thought" ? "amber" : kind === "prompt-seed" ? "pos" : "cyan");
      const initialIdeaText = input.initialIdea?.trim();
      const note: Note = {
        id,
        title: (input.title ?? "").trim().slice(0, 200),
        content: (input.content ?? "").slice(0, 20000),
        kind,
        accent,
        pinned: false,
        tags: (input.tags ?? (kind === "thought" ? ["random"] : [])).slice(0, 20),
        ideas: initialIdeaText
          ? [
              {
                id: shortId("idea"),
                text: initialIdeaText.slice(0, 500),
                stage: "spark",
                starred: false,
                createdAt: now,
              },
            ]
          : [],
        prompts: [],
        autoOrg: {
          suggestedCluster: null,
          suggestedTags: [],
          confidence: null,
          lastOrganizedAt: null,
          status: "unorganized",
        },
        createdAt: now,
        updatedAt: now,
      };
      commit([{ id, data: note }]);
      return id;
    },

    update: (id, patch) => {
      const n = find(id);
      if (!n) return;
      const next: Note = {
        ...n,
        ...patch,
        title: (patch.title ?? n.title).slice(0, 200),
        content: (patch.content ?? n.content).slice(0, 20000),
        tags: (patch.tags ?? n.tags).slice(0, 20),
        updatedAt: Date.now(),
      };
      commit([{ id, data: next }]);
    },

    remove: (id) => {
      const n = find(id);
      if (n) commit([{ id, data: null }]);
      return n;
    },

    restore: (note) => commit([{ id: note.id, data: note }]),

    addIdea: (noteId, text) => {
      const n = find(noteId);
      const trimmed = text.trim().slice(0, 500);
      if (!n || !trimmed) return;
      const idea: IdeaItem = {
        id: shortId("idea"),
        text: trimmed,
        stage: "spark",
        starred: false,
        createdAt: Date.now(),
      };
      get().update(noteId, { ideas: [idea, ...n.ideas].slice(0, 60) });
      return idea.id;
    },

    cycleIdeaStage: (noteId, ideaId) => {
      const n = find(noteId);
      if (!n) return;
      get().update(noteId, {
        ideas: n.ideas.map((i) =>
          i.id === ideaId ? { ...i, stage: NEXT_IDEA_STAGE[i.stage] } : i
        ),
      });
    },

    toggleIdeaStar: (noteId, ideaId) => {
      const n = find(noteId);
      if (!n) return;
      get().update(noteId, {
        ideas: n.ideas.map((i) => (i.id === ideaId ? { ...i, starred: !i.starred } : i)),
      });
    },

    removeIdea: (noteId, ideaId) => {
      const n = find(noteId);
      if (!n) return;
      get().update(noteId, { ideas: n.ideas.filter((i) => i.id !== ideaId) });
    },

    savePrompt: (noteId, snapshot) => {
      const n = find(noteId);
      const id = shortId("prm");
      if (!n) return id;
      const full: PromptSnapshot = {
        ...snapshot,
        id,
        title: snapshot.title.trim().slice(0, 140) || `${n.title || "Untitled"} Prompt`,
        generatedPrompt: snapshot.generatedPrompt.slice(0, 16000),
        createdAt: Date.now(),
      };
      get().update(noteId, { prompts: [full, ...n.prompts].slice(0, 30) });
      return id;
    },

    removePrompt: (noteId, promptId) => {
      const n = find(noteId);
      if (!n) return;
      get().update(noteId, { prompts: n.prompts.filter((p) => p.id !== promptId) });
    },

    runAutoOrganize: () => {
      const now = Date.now();
      const changes: { id: string; data: Note }[] = [];
      for (const n of get().notes) {
        if (n.autoOrg.status === "organized") continue;
        changes.push({
          id: n.id,
          data: { ...n, autoOrg: analyzeNoteForAutoOrg(n, now) },
        });
      }
      if (changes.length > 0) commit(changes);
      return changes.length;
    },

    acceptAutoOrg: (noteId) => {
      const n = find(noteId);
      if (!n) return;
      const mergedTags = Array.from(
        new Set([...n.tags, ...(n.autoOrg.suggestedTags ?? [])])
      ).slice(0, 20);
      get().update(noteId, {
        tags: mergedTags,
        autoOrg: {
          ...n.autoOrg,
          suggestedTags: [],
          status: "organized",
        },
      });
    },
  };
});
