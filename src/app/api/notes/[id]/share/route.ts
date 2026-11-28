import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { hashPassword, newShareToken } from "@/lib/notes";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const { password, expiresAt } = body ?? {};

  const existing = await db.note.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {
    shareToken: existing.shareToken ?? newShareToken(),
    // Sharing is not editing: keep the note's place in the sidebar.
    updatedAt: existing.updatedAt,
  };

  if (typeof password === "string" && password.length > 0) {
    if (password.length > 200) {
      return NextResponse.json({ error: "Password too long" }, { status: 400 });
    }
    data.sharePasswordHash = hashPassword(password);
  } else if (password === "" || password === null) {
    data.sharePasswordHash = null;
  }

  if (expiresAt === null || expiresAt === "") {
    data.shareExpiresAt = null;
  } else if (typeof expiresAt === "string") {
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) {
      return NextResponse.json({ error: "Invalid expiry" }, { status: 400 });
    }
    data.shareExpiresAt = date;
  }

  const note = await db.note.update({ where: { id }, data });
  return NextResponse.json({
    shareToken: note.shareToken,
    shareExpiresAt: note.shareExpiresAt,
    hasPassword: Boolean(note.sharePasswordHash),
  });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  await db.note.update({
    where: { id },
    data: { shareToken: null, sharePasswordHash: null, shareExpiresAt: null },
  });
  return NextResponse.json({ ok: true });
}
