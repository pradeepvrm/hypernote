"use client";

import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import {
  Bold,
  ChevronDown,
  CodeXml,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  MessageSquareQuote,
  Redo2,
  Table,
  Type,
  Underline,
  Undo2,
  Check,
  Plus,
  Trash2,
  Rows3,
  Columns3,
  PanelTop,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { DropdownMenu, IconButton, MenuDivider, MenuItem, Separator } from "../hyper/ui";
import { HIGHLIGHT_COLORS, TEXT_COLORS } from "./languages";
import { uploadImage } from "./upload";

type Props = {
  editor: Editor | null;
  onError: (message: string) => void;
};

const BLOCKS = [
  { label: "Normal Text", level: 0 },
  { label: "Heading 1", level: 1 },
  { label: "Heading 2", level: 2 },
  { label: "Heading 3", level: 3 },
  { label: "Heading 4", level: 4 },
];

function currentBlockLabel(editor: Editor | null): string {
  if (!editor) return "Normal Text";
  if (editor.isActive("heading")) {
    const level = editor.getAttributes("heading").level as number;
    return `Heading ${level}`;
  }
  if (editor.isActive("blockquote")) return "Quote";
  if (editor.isActive("codeBlock")) return "Code";
  return "Normal Text";
}

export function Toolbar({ editor, onError }: Props) {
  const state = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      canUndo: instance?.can().undo() ?? false,
      canRedo: instance?.can().redo() ?? false,
      bold: instance?.isActive("bold") ?? false,
      italic: instance?.isActive("italic") ?? false,
      underline: instance?.isActive("underline") ?? false,
      bullet: instance?.isActive("bulletList") ?? false,
      ordered: instance?.isActive("orderedList") ?? false,
      task: instance?.isActive("taskList") ?? false,
      blockquote: instance?.isActive("blockquote") ?? false,
      code: instance?.isActive("codeBlock") ?? false,
      table: instance?.isActive("table") ?? false,
      link: instance?.isActive("link") ?? false,
      color: (instance?.getAttributes("textStyle").color as string) ?? "",
      highlight: (instance?.getAttributes("highlight").color as string) ?? "",
    }),
  });

  const s = (state ?? {}) as NonNullable<typeof state>;
  const label = currentBlockLabel(editor);
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  if (!editor) {
    return <div className="flex h-[50px] shrink-0 items-center border-b border-app-border px-3" />;
  }

  const applyLink = (close: () => void) => {
    const url = linkUrl.trim();
    if (!url) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: /^https?:\/\//i.test(url) ? url : `https://${url}` })
        .run();
    }
    close();
  };

  return (
    <div
      className="toolbar no-print flex h-[50px] shrink-0 items-center overflow-x-auto border-b border-app-border px-3 scroll-thin"
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest("input, textarea, select")) e.preventDefault();
      }}
    >
      <div className="flex shrink-0 items-center gap-1.5 pr-2.5 md:pr-3.5">
        <IconButton
          title="Undo (Ctrl+Z)"
          disabled={!s.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Redo (Ctrl+Shift+Z)"
          disabled={!s.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 size={20} strokeWidth={1.9} />
        </IconButton>
      </div>

      <Separator />

      <div className="flex shrink-0 items-center gap-1.5 pr-2.5 md:pr-3.5">
        <DropdownMenu
          width={172}
          trigger={({ open, toggle }) => (
            <button
              type="button"
              className="flex h-8 w-[136px] items-center justify-between gap-1 rounded-md px-1.5 text-[14.5px] font-semibold text-app-fg hover:bg-app-hover"
              onClick={toggle}
              aria-haspopup="listbox"
              aria-expanded={open}
            >
              <span className="truncate">{label}</span>
              <ChevronDown size={16} className="shrink-0 text-app-muted" />
            </button>
          )}
        >
          {(close) => (
            <>
              {BLOCKS.map((b) => (
                <MenuItem
                  key={b.label}
                  active={label === b.label}
                  onClick={() => {
                    if (b.level === 0) editor.chain().focus().setParagraph().run();
                    else editor.chain().focus().toggleHeading({ level: b.level as 1 }).run();
                    close();
                  }}
                >
                  <span className={cn(b.level > 0 && "font-semibold")}>{b.label}</span>
                </MenuItem>
              ))}
              <MenuDivider />
              <MenuItem
                active={s.blockquote}
                onClick={() => {
                  editor.chain().focus().toggleBlockquote().run();
                  close();
                }}
              >
                Quote
              </MenuItem>
              <MenuItem
                active={s.code}
                onClick={() => {
                  editor.chain().focus().toggleCodeBlock().run();
                  close();
                }}
              >
                Code block
              </MenuItem>
            </>
          )}
        </DropdownMenu>

        <IconButton
          title="Bold (Ctrl+B)"
          active={s.bold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Italic (Ctrl+I)"
          active={s.italic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Underline (Ctrl+U)"
          active={s.underline}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline size={20} strokeWidth={1.9} />
        </IconButton>

        <DropdownMenu
          width={264}
          trigger={({ open, toggle }) => (
            <IconButton
              title="Link (Ctrl+K)"
              active={s.link}
              onClick={() => {
                setLinkUrl((editor.getAttributes("link").href as string) ?? "");
                toggle();
              }}
            >
              <Link2 size={20} strokeWidth={1.9} data-open={open ? "true" : undefined} />
            </IconButton>
          )}
        >
          {(close) => (
            <div className="p-1.5">
              <label className="hn-label" htmlFor="link-url">
                Link address
              </label>
              <input
                id="link-url"
                className="hn-input"
                placeholder="https://example.com"
                value={linkUrl}
                autoFocus
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyLink(close);
                }}
              />
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  className="hn-btn hn-btn-primary flex-1"
                  onClick={() => applyLink(close)}
                >
                  {s.link ? "Update" : "Add link"}
                </button>
                {s.link ? (
                  <button
                    type="button"
                    className="hn-btn"
                    onClick={() => {
                      editor.chain().focus().unsetLink().run();
                      close();
                    }}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </DropdownMenu>

        <DropdownMenu
          width={212}
          trigger={({ toggle }) => (
            <button
              type="button"
              title="Text colour"
              className={cn(
                "inline-flex h-8 items-center gap-0.5 rounded-md px-1.5 hover:bg-app-hover",
                s.color ? "text-app-fg" : "text-[var(--toolbar-icon)]",
              )}
              onClick={toggle}
            >
              <span className="relative inline-flex">
                <Type size={20} strokeWidth={1.9} />
                <span
                  className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full"
                  style={{ background: s.color || "transparent" }}
                />
              </span>
              <ChevronDown size={13} className="text-app-muted" />
            </button>
          )}
        >
          {(close) => (
            <div className="grid grid-cols-5 gap-1 p-1.5">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  className={cn(
                    "relative flex h-8 w-8 items-center justify-center rounded-md hover:bg-app-hover",
                    !c.value && "text-[11px] text-app-muted",
                  )}
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetColor().run();
                    else editor.chain().focus().setColor(c.value).run();
                    close();
                  }}
                >
                  {c.value ? (
                    <span
                      className="h-[18px] w-[18px] rounded-full border border-black/10"
                      style={{ background: c.value }}
                    />
                  ) : (
                    <span className="text-[13px] font-medium leading-none text-app-muted">A</span>
                  )}
                  {s.color === c.value ? (
                    <Check size={11} className="absolute text-app-fg mix-blend-difference" />
                  ) : null}
                </button>
              ))}
              <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-app-hover">
                <input
                  type="color"
                  className="h-[18px] w-[18px] cursor-pointer appearance-none rounded-full border border-app-border bg-transparent p-0"
                  value={s.color || "#18181b"}
                  onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
                  aria-label="Custom text colour"
                />
              </label>
            </div>
          )}
        </DropdownMenu>

        <DropdownMenu
          width={196}
          trigger={({ toggle }) => (
            <button
              type="button"
              title="Highlight colour"
              className={cn(
                "inline-flex h-8 items-center gap-0.5 rounded-md px-1.5 hover:bg-app-hover",
                s.highlight ? "text-app-fg" : "text-[var(--toolbar-icon)]",
              )}
              onClick={toggle}
            >
              <span className="relative inline-flex">
                <Highlighter size={20} strokeWidth={1.9} />
                <span
                  className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full"
                  style={{ background: s.highlight || "transparent" }}
                />
              </span>
              <ChevronDown size={13} className="text-app-muted" />
            </button>
          )}
        >
          {(close) => (
            <div className="grid grid-cols-4 gap-1 p-1.5">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  className="relative flex h-8 w-8 items-center justify-center rounded-md hover:bg-app-hover"
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetHighlight().run();
                    else editor.chain().focus().setHighlight({ color: c.value }).run();
                    close();
                  }}
                >
                  {c.value ? (
                    <span
                      className="h-[18px] w-[18px] rounded-full border border-black/10"
                      style={{ background: c.value }}
                    />
                  ) : (
                    <span className="text-[10px] text-app-muted">None</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </DropdownMenu>
      </div>

      <Separator />

      <div className="flex shrink-0 items-center gap-1.5">
        <IconButton
          title="Bulleted list"
          active={s.bullet}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Numbered list"
          active={s.ordered}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Task list"
          active={s.task}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
        >
          <ListTodo size={20} strokeWidth={1.9} />
        </IconButton>

        <DropdownMenu
          width={212}
          trigger={({ open, toggle }) => (
            <IconButton title="Table" active={s.table || open} onClick={toggle}>
              <Table size={20} strokeWidth={1.9} />
            </IconButton>
          )}
        >
          {(close) => (
            <>
              <MenuItem
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run();
                  close();
                }}
              >
                <Plus size={13} /> Insert table
              </MenuItem>
              {s.table ? (
                <>
                  <MenuItem
                    onClick={() => {
                      editor.chain().focus().addRowBefore().run();
                      close();
                    }}
                  >
                    <Rows3 size={13} /> Row above
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      editor.chain().focus().addRowAfter().run();
                      close();
                    }}
                  >
                    <Rows3 size={13} /> Row below
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      editor.chain().focus().addColumnBefore().run();
                      close();
                    }}
                  >
                    <Columns3 size={13} /> Column before
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      editor.chain().focus().addColumnAfter().run();
                      close();
                    }}
                  >
                    <Columns3 size={13} /> Column after
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      editor.chain().focus().toggleHeaderRow().run();
                      close();
                    }}
                  >
                    <PanelTop size={13} /> Header row
                  </MenuItem>
                  <MenuItem
                    danger
                    onClick={() => {
                      editor.chain().focus().deleteRow().run();
                      close();
                    }}
                  >
                    <Trash2 size={13} /> Delete row
                  </MenuItem>
                  <MenuItem
                    danger
                    onClick={() => {
                      editor.chain().focus().deleteColumn().run();
                      close();
                    }}
                  >
                    <Trash2 size={13} /> Delete column
                  </MenuItem>
                  <MenuItem
                    danger
                    onClick={() => {
                      editor.chain().focus().deleteTable().run();
                      close();
                    }}
                  >
                    <Trash2 size={13} /> Delete table
                  </MenuItem>
                </>
              ) : null}
            </>
          )}
        </DropdownMenu>

        <DropdownMenu
          width={252}
          trigger={({ open, toggle }) => (
            <IconButton title="Image" active={open} onClick={toggle}>
              <ImagePlus size={20} strokeWidth={1.9} />
            </IconButton>
          )}
        >
          {(close) => (
            <div className="p-1.5">
              <button
                type="button"
                className="hn-btn w-full"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={13} /> Upload image
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadImage(file, editor, onError);
                  e.target.value = "";
                  close();
                }}
              />
              <div className="my-2 h-px bg-app-border" />
              <label className="hn-label" htmlFor="image-url">
                Or paste a URL
              </label>
              <input
                id="image-url"
                className="hn-input"
                placeholder="https://…/image.png"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && imageUrl.trim()) {
                    editor.chain().focus().setImage({ src: imageUrl.trim() }).run();
                    setImageUrl("");
                    close();
                  }
                }}
              />
            </div>
          )}
        </DropdownMenu>

        <IconButton
          title="Quote"
          active={s.blockquote}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <MessageSquareQuote size={20} strokeWidth={1.9} />
        </IconButton>
        <IconButton
          title="Code block"
          active={s.code}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <CodeXml size={20} strokeWidth={1.9} />
        </IconButton>
      </div>
    </div>
  );
}
