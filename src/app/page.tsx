import { db } from "@/lib/db";
import { authEnabled, isAuthenticated } from "@/lib/auth";
import { docToHtml, parseDoc, seedIfEmpty } from "@/lib/notes";
import { App } from "@/components/hyper/App";
import { LoginScreen } from "@/components/hyper/LoginScreen";
import { ShareView, type ShareState } from "@/components/hyper/ShareView";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ share?: string }>;

async function getSharedNote(token: string): Promise<ShareState> {
  const note = await db.note.findUnique({ where: { shareToken: token } });
  if (!note) return { status: "notfound" };
  if (note.shareExpiresAt && note.shareExpiresAt.getTime() < Date.now()) {
    return { status: "expired" };
  }
  if (note.sharePasswordHash) return { status: "password" };
  return {
    status: "ok",
    title: note.title,
    html: note.html || docToHtml(parseDoc(note.content)),
    updatedAt: note.updatedAt.toISOString(),
    wordCount: note.wordCount,
  };
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { share } = await searchParams;

  if (share) {
    const state = await getSharedNote(share);
    return <ShareView token={share} initial={state} />;
  }

  if (!(await isAuthenticated())) {
    return <LoginScreen />;
  }

  await seedIfEmpty();

  const notes = await db.note.findMany({
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      title: true,
      text: true,
      wordCount: true,
      pinned: true,
      createdAt: true,
      updatedAt: true,
      shareToken: true,
    },
  });

  return (
    <App
      canSignOut={authEnabled()}
      initials={process.env.APP_INITIALS?.trim() || "P"}
      initialNotes={notes.map((n) => ({
        id: n.id,
        title: n.title,
        text: n.text,
        wordCount: n.wordCount,
        pinned: n.pinned,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
        shared: Boolean(n.shareToken),
      }))}
    />
  );
}
