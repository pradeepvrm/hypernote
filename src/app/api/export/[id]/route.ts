import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET(req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const note = await db.note.findUnique({ where: { id } });
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const format = req.nextUrl.searchParams.get("format") === "html" ? "html" : "txt";
  const stamp = note.updatedAt.toISOString().slice(0, 10);
  const base = (note.title || "untitled").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "note";

  if (format === "txt") {
    return new NextResponse(`${note.text}\n`, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}-${stamp}.txt"`,
      },
    });
  }

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(note.title)}</title>
<style>
  :root { color-scheme: light dark; }
  body { margin:0; background:#18181b; color:#f4f4f5; font-family:"DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
  main { max-width:760px; margin:0 auto; padding:64px 24px 96px; font-size:17px; line-height:1.7; }
  h1 { font-size:2.1rem; letter-spacing:-0.02em; margin:0 0 8px; }
  h2 { font-size:1.55rem; letter-spacing:-0.015em; margin:32px 0 8px; }
  h3 { font-size:1.2rem; margin:24px 0 6px; }
  p { margin:0 0 14px; }
  a { color:#93c5fd; }
  blockquote { margin:16px 0; padding:4px 0 4px 16px; border-left:3px solid #52525b; color:#a1a1aa; }
  pre { background:#27272a; border:1px solid #3f3f46; border-radius:10px; padding:16px; overflow:auto; font-size:13.5px; }
  code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
  :not(pre)>code { background:#27272a; padding:2px 5px; border-radius:5px; font-size:.9em; }
  table { border-collapse:collapse; width:100%; margin:20px 0; }
  th,td { border:1px solid #3f3f46; padding:8px 10px; text-align:left; }
  th { background:#27272a; }
  img { max-width:100%; border-radius:8px; }
  ul[data-type="taskList"] { list-style:none; padding-left:4px; }
  ul[data-type="taskList"] li { display:flex; gap:8px; }
  hr { border:0; border-top:1px solid #3f3f46; margin:28px 0; }
  .meta { color:#71717a; font-size:12px; margin-bottom:32px; }
  @media (prefers-color-scheme: light) {
    body { background:#fff; color:#18181b; }
    blockquote { border-color:#d4d4d8; color:#52525b; }
    pre { background:#f4f4f5; border-color:#e4e4e7; }
    :not(pre)>code { background:#f4f4f5; }
    th,td { border-color:#e4e4e7; } th { background:#f4f4f5; }
    a { color:#2563eb; } .meta { color:#71717a; }
  }
</style></head>
<body><main>
<div class="meta">Exported from Hyper Notepad · ${stamp} · ${note.wordCount} words</div>
${note.html}
</main></body></html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base}-${stamp}.html"`,
    },
  });
}
