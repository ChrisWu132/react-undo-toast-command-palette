"use client";
// Solid Parts: command palette. One file, React only. Built on the native <dialog>.
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import "./command-palette.css";

export type Command = {
  id: string;
  label: string;
  group?: string;
  keywords?: string;
  hint?: string;
  /** Return a promise and the palette stays open until it settles. */
  run: () => unknown | Promise<unknown>;
};
export type CommandPaletteProps = {
  commands: Command[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeholder?: string;
  /** Cmd (Mac) or Ctrl plus this key opens and closes. */
  hotkey?: string;
};

/** Higher is better, 0 is no match. "np" finds "New project". */
function score(c: Command, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const label = c.label.toLowerCase();
  if (label.startsWith(q)) return 4;
  if (label.split(/\s+/).map((w) => w[0]).join("").startsWith(q)) return 3;
  const all = `${label} ${c.group ?? ""} ${c.keywords ?? ""}`.toLowerCase();
  return q.split(/\s+/).every((word) => all.includes(word)) ? (label.includes(q) ? 2 : 1) : 0;
}

export function CommandPalette({ commands, open, onOpenChange, placeholder = "Type a command", hotkey = "k" }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const locked = useRef(false); // set before the next render, so two fast Enters run once
  const uid = useId();

  const ranked = commands.map((c) => ({ c, s: score(c, query) })).filter((r) => r.s).sort((a, b) => b.s - a.s).map((r) => r.c);
  // Keep groups together, groups ordered by their best match.
  const groups = [...new Set(ranked.map((c) => c.group ?? ""))];
  const shown = groups.flatMap((g) => ranked.filter((c) => (c.group ?? "") === g));
  const current = shown[Math.min(active, shown.length - 1)];

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== hotkey) return;
      e.preventDefault();
      if (!e.repeat) onOpenChange(!open);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, hotkey, onOpenChange]);

  useEffect(() => {
    const d = dialog.current!;
    if (open && !d.open) {
      setQuery("");
      setActive(0);
      d.showModal(); // traps focus and gives it back when closed
    } else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current?.id, open]);

  async function choose(c: Command) {
    if (locked.current) return;
    locked.current = true;
    setError("");
    const d = dialog.current!;
    d.close(); // focus goes back first, so the command can move it somewhere else
    try {
      const result = c.run();
      if (result instanceof Promise) {
        d.showModal(); // same tick, so nothing flickers
        setRunning(c.id);
        await result;
        d.close();
      }
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      if (!d.open) d.showModal();
      setError(`"${c.label}" did not work. Press Enter to try again.`);
    } finally {
      setRunning("");
      locked.current = false;
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    // Enter that only confirms Chinese, Japanese or Korean text must not run anything.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const last = shown.length - 1;
    const to = e.key === "ArrowDown" ? (active >= last ? 0 : active + 1)
      : e.key === "ArrowUp" ? (active <= 0 ? last : Math.min(active, last) - 1)
      : null;
    if (to !== null) {
      e.preventDefault();
      setActive(to);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat && current) void choose(current);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="sp-cmd"
      aria-label="Command palette"
      onClose={(e) => { if (e.currentTarget.open) return; setError(""); if (open) onOpenChange(false); }}
      onCancel={(e) => {
        // Escape. Change the state first, so the next shortcut never sees a stale "open".
        e.preventDefault();
        if (!running) onOpenChange(false);
      }}
      onClick={(e) => e.target === e.currentTarget && !running && onOpenChange(false)}
    >
      <div className="sp-cmd-box">
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={current ? `${uid}-${current.id}` : undefined}
          aria-label={placeholder}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          enterKeyHint="go"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setError(""); }}
          onKeyDown={onKeyDown}
        />
        <div className="sp-cmd-list" id={`${uid}-list`} role="listbox" ref={list} aria-label="Commands">
          {groups.map((g) => (
            <div role="group" aria-label={g || "Commands"} key={g}>
              {g && <div className="sp-cmd-group" aria-hidden="true">{g}</div>}
              {shown.filter((c) => (c.group ?? "") === g).map((c) => (
                <div
                  key={c.id}
                  id={`${uid}-${c.id}`}
                  role="option"
                  aria-selected={c === current}
                  className="sp-cmd-item"
                  onMouseMove={() => c !== current && setActive(shown.indexOf(c))}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void choose(c)}
                >
                  <span>{c.label}</span>
                  <small>{running === c.id ? "Working…" : c.hint}</small>
                </div>
              ))}
            </div>
          ))}
        </div>
        {!shown.length && <p className="sp-cmd-empty">Nothing matches “{query}”</p>}
        <p className="sp-cmd-error" role="alert">{error}</p>
      </div>
    </dialog>
  );
}
