"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { Bold, Code, Highlighter, Italic, Link2, Strikethrough } from "lucide-react";
import { useEffect, useRef } from "react";
import { buildExtensions } from "./extensions";
import { cn } from "@/lib/utils";

export type EditorDoc = {
  key: string;
  content: unknown;
};

type Props = {
  doc: EditorDoc | null;
  onReady: (editor: Editor | null) => void;
  onChange: (json: unknown, html: string, text: string) => void;
  onSaveRequest: () => void;
  onUploadError: (message: string) => void;
  fontSize?: string;
  width?: string;
  spellcheck?: boolean;
};

const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

export function HyperEditor({
  doc,
  onReady,
  onChange,
  onSaveRequest,
  onUploadError,
  fontSize = "16px",
  width = "760px",
  spellcheck = true,
}: Props) {
  const callbacks = useRef({ onChange, onSaveRequest, onUploadError });
  callbacks.current = { onChange, onSaveRequest, onUploadError };

  const uploadQueue = useRef(0);
  const editorRef = useRef<Editor | null>(null);
  const suppressRef = useRef(false);

  const editor = useEditor({
    extensions: buildExtensions("Start typing to get started…"),
    content: (doc?.content as Record<string, unknown>) ?? EMPTY_DOC,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose ProseMirror",
        spellcheck: spellcheck ? "true" : "false",
        "aria-label": "Note editor",
      },
      handleKeyDown(_view, event) {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          callbacks.current.onSaveRequest();
          return true;
        }
        return false;
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (files.length === 0) return false;
        const instance = editorRef.current;
        if (!instance) return false;
        event.preventDefault();
        void uploadFiles(instance, files);
        return true;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length === 0) return false;
        const instance = editorRef.current;
        if (!instance) return false;
        event.preventDefault();
        void uploadFiles(instance, files);
        return true;
      },
    },
    onUpdate({ editor: instance }) {
      if (suppressRef.current) return;
      callbacks.current.onChange(instance.getJSON(), instance.getHTML(), instance.getText());
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  async function uploadFiles(instance: Editor, files: File[]) {
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        callbacks.current.onUploadError("Only image files can be inserted");
        continue;
      }
      uploadQueue.current += 1;
      try {
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error ?? "Upload failed");
        instance.chain().focus().setImage({ src: data.url, alt: file.name }).run();
      } catch (error) {
        callbacks.current.onUploadError(error instanceof Error ? error.message : "Upload failed");
      } finally {
        uploadQueue.current -= 1;
      }
    }
  }

  // Load a different note without recreating the editor.
  const loadedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!editor || !doc) return;
    if (loadedKey.current === doc.key) return;
    loadedKey.current = doc.key;
    suppressRef.current = true;
    editor.commands.setContent((doc.content as Record<string, unknown>) ?? EMPTY_DOC);
    editor.commands.focus("end");
    setTimeout(() => {
      suppressRef.current = false;
    }, 0);
  }, [editor, doc]);

  useEffect(() => {
    onReady(editor ?? null);
    return () => onReady(null);
  }, [editor, onReady]);

  useEffect(() => {
    if (!editor) return;
    editor.view.dom.setAttribute("spellcheck", spellcheck ? "true" : "false");
  }, [editor, spellcheck]);

  return (
    <div className="editor-scroll scroll-thin">
      <div
        className="editor-canvas"
        style={
          {
            "--editor-width": width,
            "--editor-font-size": fontSize,
          } as React.CSSProperties
        }
      >
        <EditorContent editor={editor} className={cn("min-h-full")} />
        {editor ? (
          <BubbleMenu
            editor={editor}
            shouldShow={({ editor: instance, from, to }) => {
              if (from === to) return false;
              if (
                instance.isActive("codeBlock") ||
                instance.isActive("link") ||
                instance.isActive("image")
              ) {
                return false;
              }
              return true;
            }}
            className="hn-bubble"
          >
            <button type="button" title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>
              <Bold size={14} />
            </button>
            <button type="button" title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()}>
              <Italic size={14} />
            </button>
            <button type="button" title="Strikethrough" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleStrike().run()}>
              <Strikethrough size={14} />
            </button>
            <button type="button" title="Inline code" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleCode().run()}>
              <Code size={14} />
            </button>
            <button type="button" title="Highlight" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()}>
              <Highlighter size={14} />
            </button>
            <button type="button" title="Link" onMouseDown={(e) => e.preventDefault()} onClick={() => {
              const previous = editor.getAttributes("link").href as string | undefined;
              const url = window.prompt("Link address", previous ?? "https://");
              if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
            }}>
              <Link2 size={14} />
            </button>
          </BubbleMenu>
        ) : null}
      </div>
    </div>
  );
}
