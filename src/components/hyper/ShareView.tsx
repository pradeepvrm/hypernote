"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { Logo } from "./Logo";

export type ShareState =
  | { status: "ok"; title: string; html: string; updatedAt: string; wordCount: number }
  | { status: "password" }
  | { status: "expired" }
  | { status: "notfound" };

export function ShareView({ token, initial }: { token: string; initial: ShareState }) {
  const [state, setState] = useState<ShareState>(initial);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Could not open this note");
      setState({ status: "ok", ...data });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open this note");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-app-border bg-[color-mix(in_oklab,var(--app)_88%,transparent)] backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-[900px] items-center gap-2.5 px-5">
          <Logo size={18} />
          <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-app-fg">
            Hyper Notepad
          </span>
          <span className="ml-auto rounded-full border border-app-border px-2.5 py-0.5 text-[11px] font-medium text-app-muted">
            Read-only
          </span>
        </div>
      </header>

      {state.status === "password" ? (
        <div className="mx-auto max-w-[380px] px-5 py-24">
          <div className="rounded-2xl border border-app-border bg-app p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-app-raised text-app-muted">
              <Lock size={16} />
            </div>
            <h1 className="mt-3 text-[16px] font-semibold text-app-fg">Protected note</h1>
            <p className="mt-1 text-[13px] leading-relaxed text-app-muted">
              This note is password protected. Enter the password to read it.
            </p>
            <form onSubmit={unlock} className="mt-4 space-y-2.5">
              <div className="relative">
                <input
                  autoFocus
                  type={show ? "text" : "password"}
                  className="hn-input pr-9"
                  placeholder="Note password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-app-muted hover:text-app-fg"
                >
                  {show ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {error ? <p className="text-[12px] text-red-400">{error}</p> : null}
              <button type="submit" className="hn-btn hn-btn-primary w-full" disabled={busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : null}
                Unlock note
              </button>
            </form>
          </div>
        </div>
      ) : state.status === "ok" ? (
        <main className="mx-auto max-w-[820px] px-6 py-12 md:py-16">
          <article className="prose">
            <div
              className="ProseMirror !min-h-0"
              dangerouslySetInnerHTML={{ __html: state.html }}
            />
          </article>
          <footer className="mt-16 border-t border-app-border pt-5 text-[11.5px] text-app-muted">
            Shared with Hyper Notepad · {new Date(state.updatedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}{" "}
            · {state.wordCount} words
          </footer>
        </main>
      ) : (
        <div className="mx-auto max-w-[420px] px-5 py-24 text-center">
          <h1 className="text-[18px] font-semibold text-app-fg">
            {state.status === "expired" ? "This note has expired" : "Note not found"}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-app-muted">
            {state.status === "expired"
              ? "The person who shared it set an expiry date that has passed."
              : "The link may be wrong, or the note was deleted by its owner."}
          </p>
        </div>
      )}
    </div>
  );
}
