"use client";
// Solid Parts: edit in place. One file, React only.
import { useEffect, useId, useRef, useState } from "react";
import "./inline-edit.css";

export type InlineEditProps = {
  value: string;
  /** Throw (or reject) and the typed text stays on screen with a retry. */
  onSave: (next: string) => void | Promise<unknown>;
  /** What is being edited, for example "Project name". */
  label: string;
  required?: boolean;
  maxLength?: number;
};

type Mode = "view" | "edit" | "saving" | "failed";

export function InlineEdit({ value, onSave, label, required = true, maxLength }: InlineEditProps) {
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const state = useRef<Mode>("view"); // ahead of the next render, so Enter then blur saves once
  const refocus = useRef(false);
  const id = useId();
  const go = (m: Mode) => {
    state.current = m;
    setMode(m);
  };

  useEffect(() => setShown(value), [value]);
  useEffect(() => {
    if (mode === "edit" && refocus.current) input.current!.select();
    if (mode !== "edit" && refocus.current && document.activeElement === document.body) button.current?.focus();
    refocus.current = false;
  }, [mode]);

  function open() {
    if (state.current !== "view") return;
    setDraft(shown);
    setNote("");
    refocus.current = true;
    go("edit");
  }
  function cancel() {
    setNote("");
    refocus.current = true;
    go("view");
  }
  async function save(fromKeyboard: boolean) {
    if (state.current !== "edit" && state.current !== "failed") return;
    const next = draft.trim();
    if (next === shown) return fromKeyboard ? cancel() : go("view");
    if (required && !next) {
      if (!fromKeyboard) return go("view");
      return setNote(`${label} cannot be empty.`);
    }
    refocus.current = fromKeyboard;
    setNote("Saving…");
    go("saving");
    try {
      await onSave(next);
      setShown(next);
      setNote("Saved");
      go("view");
    } catch (e) {
      console.error(e);
      setNote("Could not save. Your text is still here.");
      go("failed");
    }
  }

  const editing = mode === "edit" || mode === "failed";
  return (
    <span className="sp-edit" data-mode={mode}>
      {editing ? (
        <input
          ref={input}
          autoFocus={mode === "edit"}
          value={draft}
          maxLength={maxLength}
          aria-label={label}
          aria-invalid={mode === "failed" || undefined}
          aria-describedby={id}
          enterKeyHint="done"
          onFocus={(e) => mode === "edit" && e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => state.current === "edit" && void save(false)}
          onKeyDown={(e) => {
            // Enter or Escape that belongs to an IME (Chinese, Japanese, Korean input) is not ours.
            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (e.key === "Enter") {
              e.preventDefault();
              if (!e.repeat) void save(true);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
          }}
        />
      ) : (
        <button type="button" ref={button} className="sp-edit-view" onClick={open} aria-label={`Edit ${label}: ${mode === "saving" ? draft.trim() : shown}`} aria-busy={mode === "saving"}>
          <span>{mode === "saving" ? draft.trim() : shown || "Empty"}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l.8-3L10.5 3.3a1.4 1.4 0 012 0l.2.2a1.4 1.4 0 010 2L6 12.200 3 13zM9.500 4.500l2 2" /></svg>
        </button>
      )}
      {mode === "failed" && (
        <span className="sp-edit-actions">
          <button type="button" onClick={() => void save(true)}>Retry</button>
          <button type="button" onClick={cancel}>Discard</button>
        </span>
      )}
      <span className="sp-edit-note" id={id} role="status">{note}</span>
    </span>
  );
}
