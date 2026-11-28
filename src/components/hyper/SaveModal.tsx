"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  Printer,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Field, Modal } from "./Modal";

export type ShareNote = {
  id: string;
  title: string;
  shareToken: string | null;
  shareExpiresAt: string | null;
  hasPassword: boolean;
  wordCount: number;
};

const EXPIRY_OPTIONS = [
  { value: "never", label: "Never" },
  { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

function expiryToDate(value: string): string | null {
  if (value === "never") return null;
  const map: Record<string, number> = {
    "1h": 3600_000,
    "1d": 86400_000,
    "7d": 604800_000,
    "30d": 2592000_000,
  };
  return new Date(Date.now() + map[value]).toISOString();
}

export function SaveModal({
  open,
  note,
  onClose,
  onShared,
  onToast,
}: {
  open: boolean;
  note: ShareNote | null;
  onClose: () => void;
  onShared: (note: ShareNote) => void;
  onToast: (message: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [expiry, setExpiry] = useState("never");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setCopied(false);
    setOrigin(window.location.origin);
    if (note?.shareExpiresAt) {
      const diff = new Date(note.shareExpiresAt).getTime() - Date.now();
      const hours = diff / 3600_000;
      setExpiry(hours <= 1.01 ? "1h" : hours <= 24.01 ? "1d" : hours <= 168.01 ? "7d" : "30d");
    } else {
      setExpiry("never");
    }
  }, [open, note?.shareExpiresAt]);

  const url = useMemo(() => {
    if (!note?.shareToken) return "";
    return `${origin}/?share=${note.shareToken}`;
  }, [note?.shareToken, origin]);

  if (!note) return null;

  const save = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { expiresAt: expiryToDate(expiry) };
      if (password) body.password = password;
      if (!password && note.hasPassword) body.password = null;
      const res = await fetch(`/api/notes/${note.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Could not share this note");
      onShared({
        ...note,
        shareToken: data.shareToken,
        shareExpiresAt: data.shareExpiresAt,
        hasPassword: data.hasPassword,
      });
      setPassword("");
      onToast("Share link updated");
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not share this note");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      onToast("Copy failed — select the link manually");
    }
  };

  const stopSharing = async () => {
    setBusy(true);
    await fetch(`/api/notes/${note.id}/share`, { method: "DELETE" });
    onShared({ ...note, shareToken: null, shareExpiresAt: null, hasPassword: false });
    setBusy(false);
    onToast("Sharing stopped");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share this note"
      width={520}
      footer={
        <>
          {note.shareToken ? (
            <button type="button" className="hn-btn" onClick={stopSharing} disabled={busy}>
              <Trash2 size={13} /> Stop sharing
            </button>
          ) : null}
          <button type="button" className="hn-btn" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {note.shareToken ? (
          <div>
            <Field label="Anyone with the link can view this note">
              <div className="flex gap-1.5">
                <input readOnly className="hn-input flex-1 font-mono text-[12px]" value={url} />
                <button type="button" className="hn-btn shrink-0" onClick={copy}>
                  {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
                </button>
                <a
                  className="hn-btn shrink-0"
                  href={url}
                  target="_blank"
                  rel="noreferrer norefollow"
                  aria-label="Open shared note"
                >
                  <ExternalLink size={13} />
                </a>
              </div>
            </Field>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-app-border-strong p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-app-raised text-app-muted">
                <Link2 size={15} />
              </span>
              <div>
                <p className="text-[13.5px] font-medium text-app-fg">Share with a link</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-app-muted">
                  Create a read-only link for this note. You can protect it with a password or make
                  it expire automatically.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Password (optional)" hint="Leave empty to keep it open">
            <div className="relative">
              <Lock size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-app-muted" />
              <input
                className={cn("hn-input", note.hasPassword && "pr-16")}
                style={{ paddingLeft: 32 }}
                type="password"
                placeholder={note.hasPassword ? "Password set" : "No password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              {note.hasPassword && !password ? (
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-app-muted hover:text-app-fg"
                  onClick={() => {
                    setPassword("");
                    void fetch(`/api/notes/${note.id}/share`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ password: null }),
                    }).then(async (res) => {
                      const data = await res.json();
                      onShared({ ...note, hasPassword: false });
                      onToast("Password removed");
                    });
                  }}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </Field>
          <Field label="Link expires">
            <select
              className="hn-input appearance-none"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <button
          type="button"
          className="hn-btn hn-btn-primary w-full"
          onClick={save}
          disabled={busy}
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : null}
          {note.shareToken ? "Update share settings" : "Create share link"}
        </button>

        <div className="border-t border-app-border pt-4">
          <p className="hn-label">Download</p>
          <div className="flex flex-wrap gap-1.5">
            <a className="hn-btn" href={`/api/export/${note.id}?format=txt`} download>
              <Download size={13} /> .txt
            </a>
            <a className="hn-btn" href={`/api/export/${note.id}?format=html`} download>
              <Download size={13} /> .html
            </a>
            <button type="button" className="hn-btn" onClick={() => window.print()}>
              <Printer size={13} /> Print
            </button>
          </div>
          <p className="mt-2 text-[11px] text-app-muted">
            {note.wordCount} words · saved on this server
          </p>
        </div>
      </div>
    </Modal>
  );
}
