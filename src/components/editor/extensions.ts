import { StarterKit } from "@tiptap/starter-kit";
import { Underline } from "@tiptap/extension-underline";
import { Link } from "@tiptap/extension-link";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Image } from "@tiptap/extension-image";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { Highlight } from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extension-placeholder";
import { TextAlign } from "@tiptap/extension-text-align";
import { Typography } from "@tiptap/extension-typography";
import { createLowlight } from "lowlight";
import { CodeBlock } from "./CodeBlockView";
import { Calculation } from "./Calculation";
import type { Extensions } from "@tiptap/react";

import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import json from "highlight.js/lib/languages/json";
import css from "highlight.js/lib/languages/css";
import xml from "highlight.js/lib/languages/xml";
import bash from "highlight.js/lib/languages/bash";
import sql from "highlight.js/lib/languages/sql";
import markdown from "highlight.js/lib/languages/markdown";
import rust from "highlight.js/lib/languages/rust";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import kotlin from "highlight.js/lib/languages/kotlin";
import yaml from "highlight.js/lib/languages/yaml";
import ini from "highlight.js/lib/languages/ini";
import php from "highlight.js/lib/languages/php";
import ruby from "highlight.js/lib/languages/ruby";
import csharp from "highlight.js/lib/languages/csharp";
import cpp from "highlight.js/lib/languages/cpp";
import c from "highlight.js/lib/languages/c";

/**
 * Only the languages below are registered so the client bundle stays small.
 * Unknown languages still render as plain, readable code.
 */
const lowlight = createLowlight();

const grammars: Record<string, Parameters<typeof lowlight.register>[1]> = {
  javascript,
  typescript,
  python,
  json,
  css,
  xml,
  bash,
  sql,
  markdown,
  rust,
  go,
  java,
  kotlin,
  yaml,
  ini,
  php,
  ruby,
  csharp,
  cpp,
  c,
};

for (const [name, grammar] of Object.entries(grammars)) {
  lowlight.register(name, grammar);
}
lowlight.register("html", xml);
lowlight.register("shell", bash);
lowlight.register("sh", bash);
lowlight.register("js", javascript);
lowlight.register("ts", typescript);
lowlight.register("py", python);
lowlight.register("yml", yaml);
lowlight.register("cs", csharp);
lowlight.register("golang", go);

export function buildExtensions(placeholder: string): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      codeBlock: false,
      link: false,
      underline: false,
      // Keep the blockquote button meaningful (it is its own toolbar item).
      blockquote: {},
      horizontalRule: {},
      hardBreak: false,
    }),
    Underline,
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
    }),
    TaskList.configure({ HTMLAttributes: { class: "task-list" } }),
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ HTMLAttributes: { class: "hn-image" } }),
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Typography,
    Calculation,
    Placeholder.configure({ placeholder, emptyEditorClass: "is-editor-empty" }),
    CodeBlock.configure({ lowlight, defaultLanguage: "javascript" }),
  ];
}
