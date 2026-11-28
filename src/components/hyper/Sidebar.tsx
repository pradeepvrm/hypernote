"use client";

import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  HelpCircle,
  Pin,
  PinOff,
  Search,
  Settings,
  Share2,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { DropdownMenu, MenuItem, PortalPopover } from "./ui";

export type NoteSummary = {
  id: string;
  title: string;
  excerpt?: string;
  text?: string;
  wordCount: number;
  pinned: boolean;
  updatedAt: string;
  createdAt: string;
  shared: boolean;
};

export type SortMode = "updated" | "created" | "title";

type Props = {
  notes: NoteSummary[];
  activeId: string | null;
  query: string;
  onQuery: (value: string) => void;
  sort: SortMode;
  onSort: (sort: SortMode) => void;
  onSelect: (id: string) => void;
  onNewNote: () => void;
  onDelete: (id: string) => void;
  onPin: (id: string) => void;
  onShare: (id: string) => void;
  onHelp: () => void;
  onSettings: () => void;
  open: boolean;
  onClose: () => void;
  initials: string;
};

export function Sidebar({
  notes,
  activeId,
  query,
  onQuery,
  sort,
  onSort,
  onSelect,
  onNewNote,
  onDelete,
  onPin,
  onShare,
  onHelp,
  onSettings,
  open,
  onClose,
  initials,
}: Props) {
  const [menu, setMenu] = useState<{ id: string; el: HTMLElement } | null>(null);
  const menuAnchor = useMemo<RefObject<HTMLElement | null>>(
    () => ({ current: menu?.el ?? null }),
    [menu],
  );
  const closeMenu = () => setMenu(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? notes.filter((n) =>
          `${n.title} ${n.text ?? ""} ${n.excerpt ?? ""}`.toLowerCase().includes(q),
        )
      : notes;
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "created")
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [notes, query, sort]);

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] md:hidden"
          onClick={onClose}
          aria-hidden
        />
      ) : null}

      <aside
        className={cn(
          "z-50 flex h-full w-[330px] shrink-0 flex-col bg-app",
          "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-[300px] max-md:transition-transform max-md:duration-200",
          open ? "max-md:translate-x-0" : "max-md:-translate-x-full md:hidden",
          "md:relative",
        )}
      >
        <div className="flex h-[68px] shrink-0 items-center gap-2 px-4 max-md:h-[60px]">
          <Logo size={18} />
          <span className="text-[15px] font-semibold tracking-[-0.01em] text-app-fg">
            Hyper Notepad
          </span>
          <button
            type="button"
            title="New note"
            aria-label="New note"
            onClick={onNewNote}
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-dim)] transition-colors hover:bg-app-hover hover:text-app-fg"
          >
            <SquarePen size={17} strokeWidth={1.8} />
          </button>
        </div>

        <div className="px-4 pb-1 pt-2.5">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-app-muted"
            />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search notes"
              className="h-8 w-full rounded-lg border border-app-border bg-transparent pl-8 pr-8 text-[13px] text-app-fg outline-none transition-colors placeholder:text-app-muted focus:border-[var(--app-border-strong)]"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-app-muted hover:text-app-fg"
              >
                <X size={13} />
              </button>
            ) : (
              <DropdownMenu
                width={176}
                align="end"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    aria-label="Sort notes"
                    title="Sort"
                    aria-expanded={open}
                    onClick={toggle}
                    className="rounded p-1 text-app-muted hover:text-app-fg"
                  >
                    <ArrowUpDown size={13} />
                  </button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem
                      active={sort === "updated"}
                      onClick={() => {
                        onSort("updated");
                        close();
                      }}
                    >
                      <ArrowDownWideNarrow size={13} /> Last edited
                    </MenuItem>
                    <MenuItem
                      active={sort === "created"}
                      onClick={() => {
                        onSort("created");
                        close();
                      }}
                    >
                      <ArrowDownWideNarrow size={13} /> Date created
                    </MenuItem>
                    <MenuItem
                      active={sort === "title"}
                      onClick={() => {
                        onSort("title");
                        close();
                      }}
                    >
                      A–Z
                    </MenuItem>
                  </>
                )}
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="px-5 pb-1 pt-3 text-[12px] font-medium text-app-muted">Notes</div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1">
          {filtered.length === 0 ? (
            <div className="px-3 pt-6 text-[13px] leading-relaxed text-app-muted">
              {query ? "No notes match your search." : "No notes yet. Create one to get started."}
            </div>
          ) : (
            filtered.map((note) => (
              <div
                key={note.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(note.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelect(note.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenu({ id: note.id, el: e.currentTarget });
                }}
                className={cn(
                  "group relative flex h-[41px] cursor-pointer items-center rounded-md px-2.5 text-[15px] font-[450] text-app-fg outline-none transition-colors",
                  activeId === note.id ? "bg-app-hover" : "hover:bg-app-hover/70",
                )}
              >
                {note.pinned ? (
                  <Pin size={11} className="mr-1.5 shrink-0 text-app-muted" />
                ) : null}
                <span className="truncate">{note.title || "Untitled"}</span>
                <button
                  type="button"
                  aria-label="Note actions"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu({ id: note.id, el: e.currentTarget });
                  }}
                  className="ml-auto inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-app-muted opacity-0 transition-opacity hover:bg-app-active hover:text-app-fg group-hover:opacity-100"
                >
                  <span className="text-[14px] leading-none">⋯</span>
                </button>

                {menu?.id === note.id ? (
                  <PortalPopover
                    open
                    onClose={closeMenu}
                    anchorRef={menuAnchor}
                    width={182}
                    align="end"
                    offset={4}
                  >
                    <NoteMenu
                      note={note}
                      onClose={closeMenu}
                      onDelete={() => {
                        closeMenu();
                        onDelete(note.id);
                      }}
                      onPin={() => {
                        closeMenu();
                        onPin(note.id);
                      }}
                      onShare={() => {
                        closeMenu();
                        onShare(note.id);
                      }}
                    />
                  </PortalPopover>
                ) : null}
              </div>
            ))
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-app-border px-4 py-2.5">
          <div
            title="Signed in"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-app-active text-[12px] font-semibold text-app-fg"
          >
            {initials || "P"}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onHelp}
              aria-label="Help"
              title="Help & shortcuts"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-dim)] transition-colors hover:bg-app-hover hover:text-app-fg"
            >
              <HelpCircle size={16} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              title="Settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--app-dim)] transition-colors hover:bg-app-hover hover:text-app-fg"
            >
              <Settings size={16} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function NoteMenu({
  note,
  onClose,
  onDelete,
  onPin,
  onShare,
}: {
  note: NoteSummary;
  onClose: () => void;
  onDelete: () => void;
  onPin: () => void;
  onShare: () => void;
}) {
  return (
    <>
      <MenuItem
        onClick={() => {
          onPin();
          onClose();
        }}
      >
        {note.pinned ? <PinOff size={13} /> : <Pin size={13} />}{" "}
        {note.pinned ? "Unpin" : "Pin to top"}
      </MenuItem>
      <MenuItem
        onClick={() => {
          onShare();
          onClose();
        }}
      >
        <Share2 size={13} /> {note.shared ? "Sharing settings" : "Share note"}
      </MenuItem>
      <MenuItem danger onClick={onDelete}>
        <Trash2 size={13} /> Delete
      </MenuItem>
    </>
  );
}
