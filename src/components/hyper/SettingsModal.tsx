"use client";

import { useState } from "react";
import { Field, Modal, Segmented, Toggle } from "./Modal";

export type AppSettings = {
  theme: "light" | "dark" | "system";
  width: "620px" | "760px" | "900px";
  fontSize: "15px" | "16px" | "18px";
  spellcheck: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  width: "760px",
  fontSize: "16px",
  spellcheck: true,
};

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  canSignOut,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  canSignOut: boolean;
  onSignOut: () => void;
}) {
  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    onChange({ ...settings, [key]: value });

  return (
    <Modal open={open} onClose={onClose} title="Settings" width={480}>
      <div className="space-y-5">
        <Field label="Theme">
          <Segmented
            value={settings.theme}
            onChange={(theme) => set("theme", theme)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
        </Field>

        <Field label="Editor width">
          <Segmented
            value={settings.width}
            onChange={(width) => set("width", width)}
            options={[
              { value: "620px", label: "Narrow" },
              { value: "760px", label: "Medium" },
              { value: "900px", label: "Wide" },
            ]}
          />
        </Field>

        <Field label="Text size">
          <Segmented
            value={settings.fontSize}
            onChange={(fontSize) => set("fontSize", fontSize)}
            options={[
              { value: "15px", label: "Small" },
              { value: "16px", label: "Medium" },
              { value: "18px", label: "Large" },
            ]}
          />
        </Field>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-app-fg">Spell check</p>
            <p className="text-[11.5px] text-app-muted">Underline misspelled words while typing</p>
          </div>
          <Toggle
            checked={settings.spellcheck}
            onChange={(v) => set("spellcheck", v)}
            label="Spell check"
          />
        </div>

        <div className="rounded-lg border border-app-border bg-app-raised/60 p-3 text-[11.5px] leading-relaxed text-app-muted">
          Notes are stored in a single SQLite database on this server. Images are saved alongside
          it in <code className="rounded bg-app-active px-1 py-0.5">data/uploads</code>. Back up the{" "}
          <code className="rounded bg-app-active px-1 py-0.5">data</code> folder to keep everything.
        </div>

        {canSignOut ? (
          <button type="button" className="hn-btn w-full" onClick={onSignOut}>
            Sign out
          </button>
        ) : null}
      </div>
    </Modal>
  );
}

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["Ctrl", "B"], label: "Bold" },
  { keys: ["Ctrl", "I"], label: "Italic" },
  { keys: ["Ctrl", "U"], label: "Underline" },
  { keys: ["Ctrl", "K"], label: "Insert or edit a link" },
  { keys: ["Ctrl", "S"], label: "Save and open sharing" },
  { keys: ["Ctrl", "Z"], label: "Undo" },
  { keys: ["Ctrl", "Shift", "Z"], label: "Redo" },
  { keys: ["Ctrl", "Shift", "7"], label: "Numbered list" },
  { keys: ["Ctrl", "Shift", "8"], label: "Bulleted list" },
  { keys: ["Ctrl", "Shift", "9"], label: "Task list" },
  { keys: ["Ctrl", "Alt", "1"], label: "Heading 1" },
  { keys: ["Ctrl", "Alt", "2"], label: "Heading 2" },
  { keys: ["Ctrl", "Alt", "0"], label: "Normal text" },
  { keys: ["Ctrl", "E"], label: "Inline code" },
  { keys: ["Ctrl", "Shift", "X"], label: "Strikethrough" },
  { keys: ["Ctrl", "Enter"], label: "New note" },
];

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const shortcuts = SHORTCUTS.filter((s) =>
    `${s.label} ${s.keys.join(" ")}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Modal open={open} onClose={onClose} title="Help & shortcuts" width={520}>
      <div className="space-y-4">
        <input
          className="hn-input"
          placeholder="Search shortcuts…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="scroll-thin max-h-[42vh] overflow-y-auto pr-1">
          {shortcuts.map((shortcut) => (
            <div
              key={shortcut.label}
              className="flex items-center justify-between border-b border-app-border/60 py-2 last:border-0"
            >
              <span className="text-[13px] text-app-fg">{shortcut.label}</span>
              <span className="flex gap-1">
                {shortcut.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded border border-app-border bg-app-raised px-1.5 py-0.5 text-[11px] text-app-muted"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-app-border bg-app-raised/60 p-3 text-[12px] leading-relaxed text-app-muted">
          <p className="font-medium text-app-fg">About Hyper Notepad</p>
          <p className="mt-1">
            A self-hosted, single-user notepad. Everything you write stays on your own server — no
            accounts, no cloud, no tracking. Select text to format it with the floating menu, drag
            images into the editor to upload them, and use the code block language selector for
            syntax highlighting.
          </p>
        </div>
      </div>
    </Modal>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width={400}
      footer={
        <>
          <button type="button" className="hn-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="hn-btn"
            style={{ background: "#dc2626", borderColor: "#dc2626", color: "#fff" }}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-app-muted">{message}</p>
    </Modal>
  );
}
