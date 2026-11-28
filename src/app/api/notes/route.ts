import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { noteSummarySelect, seedIfEmpty } from "@/lib/notes";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  await seedIfEmpty();

  const notes = await db.note.findMany({
    select: noteSummarySelect,
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      pinned: n.pinned,
      excerpt: (n.text ?? "").split("\n").slice(1).join(" ").slice(0, 120),
      wordCount: n.wordCount,
      updatedAt: n.updatedAt,
      createdAt: n.createdAt,
      shared: Boolean(n.shareToken),
    })),
  });
}

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const doc = { type: "doc", content: [{ type: "paragraph" }] };
  const note = await db.note.create({
    data: {
      title: "Untitled",
      content: JSON.stringify(doc),
      text: "",
    },
  });

  return NextResponse.json({
    note: {
      id: note.id,
      title: note.title,
      content: JSON.parse(note.content),
      html: "",
      text: "",
      wordCount: 0,
      charCount: 0,
      pinned: note.pinned,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      shareToken: note.shareToken,
      shared: Boolean(note.shareToken),
      shareExpiresAt: note.shareExpiresAt,
      hasPassword: Boolean(note.sharePasswordHash),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const { id, pinned } = body ?? {};
  if (typeof id !== "string") {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  const existing = await db.note.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const note = await db.note.update({
    where: { id },
    data: { pinned: Boolean(pinned), updatedAt: existing.updatedAt },
    select: { id: true, pinned: true },
  });
  return NextResponse.json({ note });
}
