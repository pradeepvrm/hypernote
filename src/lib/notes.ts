import { randomBytes, scryptSync, randomUUID } from "node:crypto";
import { db } from "@/lib/db";

export type TiptapNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

/** Flatten a Tiptap document into plain text (used for search + exports). */
export function docToText(doc: TiptapNode | null | undefined): string {
  if (!doc) return "";
  const walk = (node: TiptapNode): string => {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return "\n";
    const inner = (node.content ?? []).map(walk).join("");
    if (node.type === "listItem" || node.type === "taskItem") return inner + "\n";
    if (node.type === "tableRow") return inner + "\n";
    if (node.type === "tableCell" || node.type === "tableHeader") return inner + "\t";
    if (node.type === "codeBlock") return inner + "\n";
    if (node.type === "paragraph") return inner + "\n";
    return inner;
  };
  return (doc.content ?? [])
    .map(walk)
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The first non-empty line becomes the note title in the sidebar. */
export function deriveTitle(doc: TiptapNode | null | undefined): string {
  const text = docToText(doc).split("\n").map((l) => l.trim()).filter(Boolean);
  const first = text[0] ?? "";
  return first.replace(/\s+/g, " ").slice(0, 80) || "Untitled";
}

export function wordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Minimal Tiptap → HTML serializer used for demo notes and as a fallback for
 * notes saved before the HTML cache existed. The editor produces richer HTML
 * (with syntax highlighting spans) via `editor.getHTML()`.
 */
export function docToHtml(doc: TiptapNode | null | undefined): string {
  if (!doc) return "";
  const renderMarks = (text: string, marks?: TiptapNode["marks"]): string => {
    let out = escapeHtml(text);
    for (const mark of marks ?? []) {
      const attrs = mark.attrs ?? {};
      switch (mark.type) {
        case "bold":
          out = `<strong>${out}</strong>`;
          break;
        case "italic":
          out = `<em>${out}</em>`;
          break;
        case "underline":
          out = `<u>${out}</u>`;
          break;
        case "strike":
          out = `<s>${out}</s>`;
          break;
        case "code":
          out = `<code>${out}</code>`;
          break;
        case "link":
          out = `<a href="${escapeHtml(String(attrs.href ?? ""))}" target="_blank" rel="noopener noreferrer">${out}</a>`;
          break;
        case "textStyle":
          out = `<span style="color:${escapeHtml(String(attrs.color ?? "inherit"))}">${out}</span>`;
          break;
        case "highlight":
          out = `<mark style="background-color:${escapeHtml(String(attrs.color ?? "#fef08a"))}">${out}</mark>`;
          break;
        default:
          break;
      }
    }
    return out;
  };

  const render = (node: TiptapNode): string => {
    const kids = (node.content ?? []).map(render).join("");
    switch (node.type) {
      case "text":
        return renderMarks(node.text ?? "", node.marks);
      case "hardBreak":
        return "<br>";
      case "paragraph":
        return `<p>${kids}</p>`;
      case "heading": {
        const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
        return `<h${level}>${kids}</h${level}>`;
      }
      case "blockquote":
        return `<blockquote>${kids}</blockquote>`;
      case "codeBlock": {
        const lang = String(node.attrs?.language ?? "");
        return `<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ""}>${escapeHtml(
          (node.content ?? []).map((n) => n.text ?? "").join(""),
        )}</code></pre>`;
      }
      case "bulletList":
        return `<ul>${kids}</ul>`;
      case "orderedList":
        return `<ol>${kids}</ol>`;
      case "listItem":
        return `<li>${kids}</li>`;
      case "taskList":
        return `<ul data-type="taskList">${kids}</ul>`;
      case "taskItem": {
        const checked = Boolean(node.attrs?.checked);
        return `<li data-checked="${checked}"><input type="checkbox" disabled${
          checked ? " checked" : ""
        }> ${kids}</li>`;
      }
      case "table":
        return `<table>${kids}</table>`;
      case "tableRow":
        return `<tr>${kids}</tr>`;
      case "tableCell":
        return `<td>${kids}</td>`;
      case "tableHeader":
        return `<th>${kids}</th>`;
      case "image":
        return `<img src="${escapeHtml(String(node.attrs?.src ?? ""))}" alt="${escapeHtml(
          String(node.attrs?.alt ?? ""),
        )}">`;
      case "horizontalRule":
        return "<hr>";
      default:
        return kids;
    }
  };

  return (doc.content ?? []).map(render).join("");
}

export function parseDoc(json: string): TiptapNode | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as TiptapNode;
  } catch {
    return null;
  }
}

export function newShareToken(): string {
  return randomBytes(12).toString("base64url");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return true;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 32).toString("hex");
  return candidate.length === hash.length && candidate === hash;
}

export const noteSummarySelect = {
  id: true,
  title: true,
  pinned: true,
  updatedAt: true,
  createdAt: true,
  text: true,
  wordCount: true,
  shareToken: true,
} as const;

/* ------------------------------------------------------------------ */
/* Demo content — matches the reference screenshot on first launch.    */
/* Set SEED_DEMO=false to start with an empty notepad.                 */
/* ------------------------------------------------------------------ */

type SeedSpec = {
  title: string;
  body: TiptapNode[];
  createdAt: Date;
  pinned?: boolean;
};

const p = (text: string, marks?: TiptapNode["marks"]): TiptapNode => ({
  type: "paragraph",
  content: [{ type: "text", text, marks }],
});
const h = (level: number, text: string): TiptapNode => ({
  type: "heading",
  attrs: { level },
  content: [{ type: "text", text }],
});
const ul = (items: string[]): TiptapNode => ({
  type: "bulletList",
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const quote = (text: string): TiptapNode => ({
  type: "blockquote",
  content: [p(text)],
});

const demoNotes: SeedSpec[] = [
  {
    title: "24 Nov. 2025,",
    createdAt: new Date("2025-11-24T09:12:00Z"),
    body: [
      p("24 Nov. 2025,"),
      p("Monday. Slow start, good finish."),
      h(2, "Today"),
      ul([
        "Cleared the inbox to zero before lunch",
        "Shipped the sidebar search debouncing",
        "Booked flights for the December trip",
      ]),
      h(2, "Notes"),
      p(
        "The trick with cold mornings is to start before you feel ready. Momentum does the rest.",
      ),
    ],
  },
  {
    title: "23 Nov. 2025,",
    createdAt: new Date("2025-11-23T18:40:00Z"),
    body: [
      p("23 Nov. 2025,"),
      p("Sunday. Long walk, no phone."),
      p("Cooked the lemon pasta again — the one with the burnt edges that everyone pretends is intentional."),
      quote("Rest is not a reward for finishing. It is part of the work."),
    ],
  },
  {
    title: "22 Nov. 2025,",
    createdAt: new Date("2025-11-22T11:05:00Z"),
    body: [
      p("22 Nov. 2025,"),
      p("Saturday. Rain all afternoon."),
      h(2, "Reading list"),
      ul([
        "The design of everyday things — chapter 4",
        "A pattern language — the small public squares",
      ]),
      p("Started sketching the reading nook. Two chairs, one lamp, no desk."),
    ],
  },
  {
    title: "21 Nov. 2025,",
    createdAt: new Date("2025-11-21T20:15:00Z"),
    body: [
      p("21 Nov. 2025,"),
      p("Friday. Release day."),
      p("Cut 2.4 this morning: faster sync, smaller bundle, a proper empty state. The empty state took longer than the sync."),
      {
        type: "codeBlock",
        attrs: { language: "bash" },
        content: [{ type: "text", text: "git tag v2.4.0 && git push --tags\nnpm run build && pm2 reload notepad" }],
      },
    ],
  },
  {
    title: "18 Nov. 2025,",
    createdAt: new Date("2025-11-18T08:30:00Z"),
    body: [
      p("18 Nov. 2025,"),
      p("Tuesday. Early meeting, late dinner."),
      p("Retro notes: ship smaller, demo earlier, write the docs while the code is still warm."),
    ],
  },
  {
    title: "17 Nov. 2025,",
    createdAt: new Date("2025-11-17T16:20:00Z"),
    body: [
      p("17 Nov. 2025,"),
      p("Monday. Wrote for two hours before opening anything else."),
      p("Draft outline for the talk: the part people remember is the part you almost cut."),
    ],
  },
  {
    title: "16 Nov. 2025,",
    createdAt: new Date("2025-11-16T10:10:00Z"),
    body: [
      p("16 Nov. 2025,"),
      p("Sunday. Market, then nothing."),
      p("Bought the last of the season's tomatoes. Roasted them slow with garlic and ate them on toast standing up."),
    ],
  },
  {
    title: "15 Nov. 2025,",
    createdAt: new Date("2025-11-15T19:00:00Z"),
    body: [
      p("15 Nov. 2025,"),
      p("Saturday. Fixed the squeaky door, finally."),
      p("Also fixed the flaky test by deleting the test. (Kidding — added a clock mock.)"),
    ],
  },
  {
    title: "14 Nov. 2025[1],",
    createdAt: new Date("2025-11-14T13:45:00Z"),
    body: [
      p("14 Nov. 2025[1],"),
      p("Friday, second entry."),
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              { type: "tableHeader", content: [p("Project")] },
              { type: "tableHeader", content: [p("Status")] },
              { type: "tableHeader", content: [p("Next")] },
            ],
          },
          {
            type: "tableRow",
            content: [
              { type: "tableCell", content: [p("Notepad")] },
              { type: "tableCell", content: [p("Shipped")] },
              { type: "tableCell", content: [p("Sharing")] },
            ],
          },
          {
            type: "tableRow",
            content: [
              { type: "tableCell", content: [p("Reading app")] },
              { type: "tableCell", content: [p("Prototype")] },
              { type: "tableCell", content: [p("Import")] },
            ],
          },
        ],
      },
    ],
  },
  {
    title: "14 Nov. 2025,",
    createdAt: new Date("2025-11-14T08:00:00Z"),
    body: [
      p("14 Nov. 2025,"),
      p("Friday. Cold, clear, quiet."),
      p("Weekly review: three things done, two carried over, one dropped on purpose."),
    ],
  },
  {
    title: "FirstNote",
    createdAt: new Date("2025-11-01T09:00:00Z"),
    body: [
      p("FirstNote"),
      p("Welcome to Hyper Notepad — your notes, on your own server."),
      h(2, "Writing"),
      p("Everything you type is saved automatically. Use the toolbar for headings, lists, tables, images and code."),
      {
        type: "codeBlock",
        attrs: { language: "javascript" },
        content: [
          {
            type: "text",
            text: "const note = await db.note.create({\n  data: { title: \"Hello\" },\n});",
          },
        ],
      },
      h(2, "Shortcuts"),
      ul([
        "Ctrl/Cmd + B — bold",
        "Ctrl/Cmd + I — italic",
        "Ctrl/Cmd + S — save and share",
        "Ctrl/Cmd + K — insert a link",
      ]),
      {
        type: "taskList",
        content: [
          { type: "taskItem", attrs: { checked: true }, content: [p("Install the app")] },
          { type: "taskItem", attrs: { checked: false }, content: [p("Write something")] },
        ],
      },
      p("Open Settings to switch between light and dark mode, change the editor width or font size. Open Help for every shortcut."),
    ],
  },
];

export async function seedIfEmpty(): Promise<void> {
  if ((process.env.SEED_DEMO ?? "").toLowerCase() === "false") return;
  const count = await db.note.count();
  if (count > 0) return;

  for (const spec of demoNotes) {
    const doc: TiptapNode = { type: "doc", content: spec.body };
    const text = docToText(doc);
    await db.note.create({
      data: {
        title: spec.title,
        content: JSON.stringify(doc),
        html: docToHtml(doc),
        text,
        wordCount: wordCount(text),
        charCount: text.length,
        pinned: spec.pinned ?? false,
        createdAt: spec.createdAt,
        updatedAt: spec.createdAt,
      },
    });
  }
}
