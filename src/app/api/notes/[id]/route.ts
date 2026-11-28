import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { deriveTitle, docToText, parseDoc, wordCount } from "@/lib/notes";

type Params = { params: Promise<{ id: string }> };

function serialize(note: {
  id: string;
  title: string;
  content: string;
  html: string;
  text: string;
  wordCount: number;
  charCount: number;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
  shareToken: string | null;
  shareExpiresAt: Date | null;
  sharePasswordHash: string | null;
}) {
  return {
    id: note.id,
    title: note.title,
    content: parseDoc(note.content) ?? { type: "doc", content: [] },
    html: note.html,
    text: note.text,
    wordCount: note.wordCount,
    charCount: note.charCount,
    pinned: note.pinned,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    shareToken: note.shareToken,
    shared: Boolean(note.shareToken),
    shareExpiresAt: note.shareExpiresAt,
    hasPassword: Boolean(note.sharePasswordHash),
  };
}

export async function GET(_req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const note = await db.note.findUnique({ where: { id } });
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ note: serialize(note) });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const { content, html, text, pinned } = body ?? {};

  const existing = await db.note.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (content !== undefined) {
    const doc = parseDoc(JSON.stringify(content)) ?? null;
    if (!doc) return NextResponse.json({ error: "Invalid document" }, { status: 400 });
    const plain = typeof text === "string" ? text : docToText(doc);
    data.content = JSON.stringify(doc);
    data.text = plain;
    data.title = deriveTitle(doc);
    data.wordCount = wordCount(plain);
    data.charCount = plain.length;
    if (typeof html === "string") data.html = html;
  }
  if (typeof pinned === "boolean") data.pinned = pinned;

  const note = await db.note.update({ where: { id }, data });
  return NextResponse.json({ note: serialize(note) });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  await db.note.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
