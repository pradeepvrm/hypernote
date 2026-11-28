"use client";

import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export function IconButton({
  onClick,
  disabled,
  active,
  title,
  children,
  className,
  label,
}: {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  active?: boolean;
  title?: string;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={label ?? title}
      disabled={disabled}
      data-active={active ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors",
        "text-[var(--toolbar-icon)] hover:bg-app-hover hover:text-app-fg",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--toolbar-icon)]",
        "data-[active=true]:bg-app-hover data-[active=true]:text-app-fg",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Small anchored popover used by the toolbar dropdowns. */
export function AnchoredPopover({
  open,
  onClose,
  children,
  width,
  align = "start",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  align?: "start" | "center" | "end";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      className={cn(
        "hn-popover absolute top-[calc(100%+6px)] z-50",
        align === "start" && "left-0",
        align === "center" && "left-1/2 -translate-x-1/2",
        align === "end" && "right-0",
      )}
      style={width ? { width } : undefined}
    >
      {children}
    </div>
  );
}

export function MenuItem({
  onClick,
  children,
  danger,
  shortcut,
  active,
}: {
  onClick?: () => void;
  children: ReactNode;
  danger?: boolean;
  shortcut?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className="hn-item"
      data-danger={danger ? "true" : undefined}
      onClick={onClick}
    >
      {children}
      {active ? <span className="ml-auto text-[11px] text-[var(--app-muted)]">✓</span> : null}
      {shortcut ? <kbd>{shortcut}</kbd> : null}
    </button>
  );
}

export function Separator() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-app-border" aria-hidden />;
}

export function usePopover() {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const close = useCallback(() => setOpen(false), []);
  return { open, toggle, close };
}
