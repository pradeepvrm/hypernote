"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { Logo } from "./Logo";

export function LoginScreen() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Wrong password");
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wrong password");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-[380px] rounded-2xl border border-app-border bg-app p-7 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-2.5">
          <Logo size={22} />
          <span className="text-[17px] font-semibold tracking-[-0.01em] text-app-fg">
            Hyper Notepad
          </span>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-app-muted">
          This notepad is private. Enter the password to continue.
        </p>
        <form onSubmit={submit} className="mt-5 space-y-2.5">
          <label className="block">
            <span className="hn-label">Password</span>
            <div className="relative">
              <Lock size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-app-muted" />
              <input
                autoFocus
                type="password"
                className="hn-input"
                style={{ paddingLeft: 32 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
            </div>
          </label>
          {error ? <p className="text-[12px] text-red-400">{error}</p> : null}
          <button type="submit" className="hn-btn hn-btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : null}
            Unlock notepad
          </button>
        </form>
        <p className="mt-4 text-center text-[11px] text-app-muted">
          Set <code className="rounded bg-app-raised px-1 py-0.5">APP_PASSWORD</code> in your .env
          file to change this password.
        </p>
      </div>
    </div>
  );
}
