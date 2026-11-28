import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { docToHtml, parseDoc, verifyPassword } from "@/lib/notes";

type Params = { params: Promise<{ token: string }> };

function payload(note: {
  title: string;
  content: string;
  html: string;
  text: string;
  updatedAt: Date;
  wordCount: number;
  sharePasswordHash: string | null;
  shareExpiresAt: Date | null;
}) {
  return {
    title: note.title,
    html: note.html || docToHtml(parseDoc(note.content)),
    text: note.text,
    updatedAt: note.updatedAt,
    wordCount: note.wordCount,
    hasPassword: Boolean(note.sharePasswordHash),
    expiresAt: note.shareExpiresAt,
  };
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const note = await db.note.findUnique({ where: { shareToken: token } });

  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (note.shareExpiresAt && note.shareExpiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "This note has expired" }, { status: 410 });
  }
  if (note.sharePasswordHash) {
    return NextResponse.json({ hasPassword: true }, { status: 401 });
  }
  return NextResponse.json(payload(note));
}

export async function POST(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const note = await db.note.findUnique({ where: { shareToken: token } });

  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (note.shareExpiresAt && note.shareExpiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "This note has expired" }, { status: 410 });
  }
  if (!note.sharePasswordHash) return NextResponse.json(payload(note));

  const body = await req.json().catch(() => ({}));
  const password = String(body?.password ?? "");
  if (!verifyPassword(password, note.sharePasswordHash)) {
    return NextResponse.json({ error: "Wrong password", hasPassword: true }, { status: 401 });
  }
  return NextResponse.json(payload(note));
}
