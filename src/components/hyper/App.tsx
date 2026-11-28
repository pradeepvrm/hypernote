"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useTheme } from "next-themes";
import type { Editor } from "@tiptap/react";
import {
  Info,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as SettingsIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PortalPopover } from "./ui";
import { Sidebar, type NoteSummary, type SortMode } from "./Sidebar";
import { HyperEditor, type EditorDoc } from "../editor/HyperEditor";
import { Toolbar } from "../editor/Toolbar";
import { SaveModal, type ShareNote } from "./SaveModal";
import {
  ConfirmDialog,
  DEFAULT_SETTINGS,
  HelpModal,
  SettingsModal,
  type AppSettings,
} from "./SettingsModal";

const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

type NoteResponse = {
  id: string;
  title: string;
  content: unknown;
  html: string;
  text: string;
  wordCount: number;
  charCount: number;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  shareToken: string | null;
  shared: boolean;
  shareExpiresAt: string | null;
  hasPassword: boolean;
};

function toSummary(note: NoteResponse): NoteSummary {
  return {
    id: note.id,
    title: note.title,
    text: note.text,
    wordCount: note.wordCount,
    pinned: note.pinned,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    shared: note.shared,
  };
}

function toShareNote(note: NoteResponse | null): ShareNote | null {
  if (!note) return null;
  return {
    id: note.id,
    title: note.title,
    shareToken: note.shareToken,
    shareExpiresAt: note.shareExpiresAt,
    hasPassword: note.hasPassword,
    wordCount: note.wordCount,
  };
}

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function App({
  initialNotes,
  canSignOut,
  initials,
}: {
  initialNotes: NoteSummary[];
  canSignOut: boolean;
  initials: string;
}) {
  const { setTheme } = useTheme();

  const [notes, setNotes] = useState<NoteSummary[]>(initialNotes);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [active, setActive] = useState<NoteResponse | null>(null);
  const [doc, setDoc] = useState<EditorDoc | null>({
    key: "draft",
    content: EMPTY_DOC,
  });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("updated");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [saveOpen, setSaveOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoAnchor = useRef<HTMLButtonElement | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [toast, setToast] = useState<string | null>(null);
  const [liveWords, setLiveWords] = useState(0);
  const [liveChars, setLiveChars] = useState(0);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const activeIdRef = useRef<string | null>(null);
  const pendingRef = useRef<{
    id: string | null;
    json: unknown;
    html: string;
    text: string;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const creatingRef = useRef<Promise<string | null> | null>(null);
  const openCounter = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ------------------------------ settings ------------------------------ */

  useEffect(() => {
    try {
      const raw = localStorage.getItem("hn:settings");
      if (raw) {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as AppSettings;
        setSettings(parsed);
        setTheme(parsed.theme);
      } else {
        setTheme(DEFAULT_SETTINGS.theme);
      }
    } catch {
      setTheme(DEFAULT_SETTINGS.theme);
    }
  }, [setTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setSidebarOpen(window.innerWidth >= 900);
  }, []);

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    setTheme(next.theme);
    try {
      localStorage.setItem("hn:settings", JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  /* -------------------------------- toast ------------------------------- */

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  /* -------------------------------- saving ------------------------------ */

  const createNote = useCallback(async (): Promise<string | null> => {
    if (creatingRef.current) return creatingRef.current;
    creatingRef.current = (async () => {
      try {
        const res = await fetch("/api/notes", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error("Could not create the note");
        const note = data.note as NoteResponse;
        setNotes((prev) => [toSummary(note), ...prev]);
        return note.id as string;
      } catch {
        showToast("Could not create the note");
        return null;
      } finally {
        creatingRef.current = null;
      }
    })();
    return creatingRef.current;
  }, [showToast]);

  const flush = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;

    let id = pending.id;
    if (!id) {
      id = await createNote();
      if (!id) return;
      activeIdRef.current = id;
      setActiveId(id);
    }

    setStatus("saving");
    try {
      const res = await fetch(`/api/notes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: pending.json,
          html: pending.html,
          text: pending.text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Save failed");
      const saved = data.note as NoteResponse;
      setNotes((prev) => {
        const index = prev.findIndex((n) => n.id === saved.id);
        const summary = toSummary(saved);
        if (index === -1) return [summary, ...prev];
        const next = [...prev];
        next[index] = summary;
        return next;
      });
      setActive((prev) => (!prev || prev.id === saved.id ? saved : prev));
      setLiveWords(saved.wordCount);
      setLiveChars(saved.charCount);
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 1400);
    } catch {
      setStatus("error");
      showToast("Couldn’t save — check your connection");
    }
  }, [createNote, showToast]);

  const queueSave = useCallback(
    (json: unknown, html: string, text: string) => {
      pendingRef.current = { id: activeIdRef.current, json, html, text };
      setLiveWords(countWords(text));
      setLiveChars(text.length);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flush(), 700);
    },
    [flush],
  );

  /* ------------------------------ navigation ---------------------------- */

  const openNote = useCallback(
    async (id: string, focus = true) => {
      if (pendingRef.current) void flush();
      if (id === activeIdRef.current) return;
      const counter = ++openCounter.current;
      activeIdRef.current = id;
      setActiveId(id);

      try {
        const res = await fetch(`/api/notes/${id}`);
        if (!res.ok) throw new Error("Not found");
        const data = await res.json();
        if (counter !== openCounter.current) return;
        const note = data.note as NoteResponse;
        setActive(note);
        setDoc({ key: note.id, content: note.content });
        setLiveWords(note.wordCount);
        setLiveChars(note.charCount);
        if (focus) {
          setTimeout(() => editor?.commands.focus("end"), 30);
        }
        if (window.innerWidth < 900) setSidebarOpen(false);
      } catch {
        showToast("Couldn’t open that note");
      }
    },
    [editor, flush, showToast],
  );

  const newNote = useCallback(() => {
    if (pendingRef.current) void flush();
    openCounter.current += 1;
    activeIdRef.current = null;
    setActiveId(null);
    setActive(null);
    setLiveWords(0);
    setLiveChars(0);
    setDoc({ key: `draft-${Date.now()}`, content: EMPTY_DOC });
    setSidebarOpen(window.innerWidth >= 900);
    setTimeout(() => editor?.commands.focus("end"), 30);
  }, [editor, flush]);

  const deleteNote = useCallback(
    async (id: string) => {
      await fetch(`/api/notes/${id}`, { method: "DELETE" });
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (activeIdRef.current === id) {
        openCounter.current += 1;
        activeIdRef.current = null;
        setActiveId(null);
        setActive(null);
        setDoc({ key: `draft-${Date.now()}`, content: EMPTY_DOC });
      }
      showToast("Note deleted");
    },
    [showToast],
  );

  const togglePin = useCallback(async (id: string) => {
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    const pinned = !note.pinned;
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pinned } : n)));
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, pinned }),
    });
  }, [notes]);

  const doSave = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    await flush();
    if (!activeIdRef.current && !pendingRef.current) {
      showToast("Start typing to save a note");
      return;
    }
    setSaveOpen(true);
  }, [flush, showToast]);

  const openShare = useCallback(
    async (id: string) => {
      if (id !== activeIdRef.current) {
        await openNote(id, false);
      }
      setSaveOpen(true);
    },
    [openNote],
  );

  /* ----------------------------- keyboard ------------------------------ */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        newNote();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newNote]);

  const statusLabel =
    status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Not saved" : "";

  return (
    <div className="app-shell">
      <div className="app-frame">
        <Sidebar
          notes={notes}
          activeId={activeId}
          query={query}
          onQuery={setQuery}
          sort={sort}
          onSort={setSort}
          onSelect={(id) => void openNote(id)}
          onNewNote={newNote}
          onDelete={setPendingDelete}
          onPin={togglePin}
          onShare={(id) => void openShare(id)}
          onHelp={() => setHelpOpen(true)}
          onSettings={() => setSettingsOpen(true)}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          initials={initials}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="no-print flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-app-border px-4 max-md:h-[60px]">
            <div className="flex items-center gap-1">
              {!sidebarOpen ? (
                <button
                  type="button"
                  aria-label="Show sidebar"
                  title="Show sidebar"
                  onClick={() => setSidebarOpen(true)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-dim)] transition-colors hover:bg-app-hover hover:text-app-fg"
                >
                  <PanelLeftOpen size={17} strokeWidth={1.8} />
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Hide sidebar"
                title="Hide sidebar"
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-dim)] transition-colors hover:bg-app-hover hover:text-app-fg",
                  !sidebarOpen && "hidden",
                )}
              >
                <PanelLeftClose size={17} strokeWidth={1.8} />
              </button>

              <div className="relative">
                <button
                  ref={infoAnchor}
                  type="button"
                  aria-label="Note information"
                  title="Note information"
                  aria-expanded={infoOpen}
                  onClick={() => setInfoOpen((v) => !v)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--toolbar-icon)] transition-colors hover:bg-app-hover hover:text-app-fg"
                >
                  <Info size={17} strokeWidth={1.8} />
                </button>
                <PortalPopover
                  open={infoOpen}
                  onClose={() => setInfoOpen(false)}
                  anchorRef={infoAnchor as RefObject<HTMLElement | null>}
                  width={268}
                >
                  <div className="p-2">
                    <p className="text-[12px] font-medium text-app-muted">Note details</p>
                      <dl className="mt-2 space-y-1.5 text-[12.5px]">
                        <div className="flex justify-between gap-4">
                          <dt className="text-app-muted">Words</dt>
                          <dd className="tabular-nums text-app-fg">{liveWords}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-app-muted">Characters</dt>
                          <dd className="tabular-nums text-app-fg">{liveChars}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-app-muted">Created</dt>
                          <dd className="text-right text-app-fg">
                            {active
                              ? new Date(active.createdAt).toLocaleDateString("en-GB", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "—"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-app-muted">Edited</dt>
                          <dd className="text-right text-app-fg">
                            {active
                              ? new Date(active.updatedAt).toLocaleString("en-GB", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Unsaved"}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-app-muted">Status</dt>
                          <dd className="text-app-fg">
                            {activeId ? (active?.shared ? "Shared" : "Private") : "New note"}
                          </dd>
                        </div>
                      </dl>
                  <div className="mt-2 flex gap-1.5 border-t border-app-border pt-2">
                    <button
                      type="button"
                      className="hn-btn flex-1 text-[12px]"
                      onClick={() => {
                        setInfoOpen(false);
                        void doSave();
                      }}
                    >
                      Share
                    </button>
                    <button
                      type="button"
                      className="hn-btn flex-1 text-[12px]"
                      onClick={() => {
                        setInfoOpen(false);
                        setSettingsOpen(true);
                      }}
                    >
                      <SettingsIcon size={12} /> Settings
                    </button>
                  </div>
                  </div>
                </PortalPopover>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "text-[12px] text-app-muted transition-opacity",
                  status === "idle" ? "opacity-0" : "opacity-100",
                )}
                aria-live="polite"
              >
                {status === "saving" ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={11} className="animate-spin" /> {statusLabel}
                  </span>
                ) : (
                  statusLabel
                )}
              </span>
              <button
                type="button"
                onClick={() => void doSave()}
                className="inline-flex h-8 items-center rounded-lg bg-app-fg px-3.5 text-[13.5px] font-semibold text-app transition-opacity hover:opacity-85 active:scale-[0.98]"
              >
                Save
              </button>
            </div>
          </header>

          <Toolbar editor={editor} onError={showToast} />

          <HyperEditor
            doc={doc}
            onReady={setEditor}
            onChange={queueSave}
            onSaveRequest={() => void doSave()}
            onUploadError={showToast}
            fontSize={settings.fontSize}
            width={settings.width}
            spellcheck={settings.spellcheck}
          />
        </main>
      </div>

      <SaveModal
        open={saveOpen}
        note={toShareNote(active)}
        onClose={() => setSaveOpen(false)}
        onShared={(next) => {
          setActive((prev) =>
            prev && prev.id === next.id
              ? {
                  ...prev,
                  shareToken: next.shareToken,
                  shareExpiresAt: next.shareExpiresAt,
                  hasPassword: next.hasPassword,
                }
              : prev,
          );
          setNotes((prev) =>
            prev.map((n) => (n.id === next.id ? { ...n, shared: Boolean(next.shareToken) } : n)),
          );
        }}
        onToast={showToast}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        canSignOut={canSignOut}
        onSignOut={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          window.location.reload();
        }}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this note?"
        message="This removes the note from this server, including its share link. This cannot be undone."
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteNote(pendingDelete);
          setPendingDelete(null);
        }}
      />

      {toast ? <div className="hn-toast">{toast}</div> : null}
    </div>
  );
}
