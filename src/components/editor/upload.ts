"use client";

import type { Editor } from "@tiptap/react";

export async function uploadImage(
  file: File,
  editor: Editor,
  onError?: (message: string) => void,
) {
  try {
    if (!file.type.startsWith("image/")) {
      onError?.("Only image files can be inserted");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? "Upload failed");
    editor.chain().focus().setImage({ src: data.url, alt: file.name }).run();
  } catch (error) {
    onError?.(error instanceof Error ? error.message : "Upload failed");
  }
}
