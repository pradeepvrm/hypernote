"use client";

import { cn } from "@/lib/utils";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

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

/**
 * Fixed-position popover rendered in a portal, anchored to an element.
 * Because it escapes every `overflow: hidden` container it can never be
 * clipped by a scrolling toolbar or list, and it flips up when it would
 * run off the bottom of the viewport.
 */
export function PortalPopover({
  open,
  onClose,
  anchorRef,
  width,
  align = "start",
  offset = 6,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  width?: number;
  align?: "start" | "center" | "end";
  offset?: number;
  children: ReactNode;
}) {
  const contentRef = useRef<HTMLDivElement | null>(null);

  // Position imperatively (no state) so the popover never flickers and the
  // react-hooks lint rules about setState-in-effect stay happy.
  useLayoutEffect(() => {
    if (!open) return;
    const content = contentRef.current;
    const anchor = anchorRef.current;
    if (!content || !anchor) return;

    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const w = content.offsetWidth;
      const h = content.offsetHeight;
      let top = rect.bottom + offset;
      if (top + h > window.innerHeight - 8) {
        top = Math.max(8, rect.top - h - offset);
      }
      let left = rect.left;
      if (align === "end") left = rect.right - w;
      if (align === "center") left = rect.left + rect.width / 2 - w / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      content.style.top = `${top}px`;
      content.style.left = `${left}px`;
      content.style.visibility = "visible";
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchorRef, align, offset]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (contentRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={contentRef}
      className="hn-popover fixed z-[90]"
      style={{ width, top: -9999, left: -9999, visibility: "hidden" }}
      onMouseDown={(event) => {
        // Keep the editor selection alive while picking colours etc.
        const target = event.target as HTMLElement;
        if (!target.closest("input, textarea, select")) event.preventDefault();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

/** Trigger + portal popover in one component. */
export function DropdownMenu({
  trigger,
  children,
  width,
  align = "start",
  className,
}: {
  trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  width?: number;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <div ref={anchorRef} className={cn("relative inline-flex", className)}>
      {trigger({ open, toggle })}
      <PortalPopover open={open} onClose={close} anchorRef={anchorRef} width={width} align={align}>
        {children(close)}
      </PortalPopover>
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

/** Horizontal divider for use inside vertical menus. */
export function MenuDivider() {
  return <div className="my-1 h-px bg-app-border" aria-hidden />;
}
