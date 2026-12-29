"use client";
// Solid Parts: undo toast. One file, React only.
// Your screen changes at once; the real delete waits until Undo is no longer possible.
import { useEffect, useSyncExternalStore } from "react";
import "./undo-toast.css";

export type Undoable = {
  message: string;
  /** The real, irreversible action. Runs exactly once, unless the user undoes. */
  commit: () => unknown | Promise<unknown>;
  /** Put the screen back. Also runs if commit throws. */
  undo: () => void;
  /** Same key while it is still pending is ignored, so a double click does one thing. */
  key?: string;
  duration?: number;
  failedMessage?: string;
};

type Toast = Undoable & { id: number; left: number; since: number; timer: number; failed?: boolean };
let toasts: Toast[] = [];
let nextId = 1;
const busy = new Set<string>(); // keys whose commit is pending or running
const holds = new Set<string>(); // reasons the clocks are stopped
const listeners = new Set<() => void>();
const set = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const none: Toast[] = [];

function run(t: Toast) {
  if (t.failed || holds.size) return;
  t.since = Date.now();
  t.timer = window.setTimeout(() => void commit(t.id), t.left);
}
function stopClock(t: Toast) {
  if (!t.timer) return;
  clearTimeout(t.timer);
  t.timer = 0;
  t.left = Math.max(0, t.left - (Date.now() - t.since));
}
function hold(reason: string, on: boolean) {
  if (on === holds.has(reason)) return;
  if (on) {
    holds.add(reason);
    toasts.forEach(stopClock);
  } else {
    holds.delete(reason);
    if (!holds.size) toasts.forEach(run);
  }
  set([...toasts]);
}
function take(id: number) {
  const t = toasts.find((x) => x.id === id);
  if (!t) return;
  clearTimeout(t.timer);
  set(toasts.filter((x) => x !== t));
  // The pointer or focus was on a toast that no longer exists.
  if (!toasts.length) { holds.delete("hover"); holds.delete("focus"); }
  return t;
}

async function commit(id: number) {
  const t = take(id);
  if (!t || t.failed) return;
  try {
    await t.commit();
  } catch (e) {
    console.error(e);
    t.undo();
    const failed = { ...t, id: nextId++, failed: true, timer: 0, message: t.failedMessage ?? "That did not work. Nothing was changed." };
    set([...toasts, failed]);
  } finally {
    if (t.key) busy.delete(t.key);
  }
}
function revert(id: number) {
  const t = take(id);
  if (!t) return;
  if (t.key) busy.delete(t.key);
  if (!t.failed) t.undo();
}

/** Call this right after you have removed the thing from the screen. */
export function undoable(action: Undoable): boolean {
  if (action.key) {
    if (busy.has(action.key)) return false;
    busy.add(action.key);
  }
  const t: Toast = { ...action, id: nextId++, left: action.duration ?? 6000, since: 0, timer: 0 };
  set([...toasts, t]);
  run(t);
  return true;
}

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** Mount once, near the root of your app. */
export function UndoToaster() {
  const all = useSyncExternalStore(subscribe, () => toasts, () => none);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "z" || e.defaultPrevented || typing(e.target)) return;
      const last = [...toasts].reverse().find((t) => !t.failed);
      if (!last) return;
      e.preventDefault();
      revert(last.id);
    };
    const hidden = () => hold("hidden", document.visibilityState === "hidden");
    // Leaving the page: do the pending actions now. Use fetch with keepalive: true in commit.
    const leaving = () => toasts.filter((t) => !t.failed).forEach((t) => void commit(t.id));
    window.addEventListener("keydown", key);
    window.addEventListener("pagehide", leaving);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pagehide", leaving);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  return (
    <section
      className="sp-toasts"
      aria-label="Notifications"
      data-held={holds.size ? "" : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && hold("hover", true)}
      onPointerLeave={() => hold("hover", false)}
      onFocus={() => hold("focus", true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hold("focus", false)}
    >
      {all.slice(-3).map((t) => (
        <div className="sp-toast" key={t.id} data-failed={t.failed || undefined}>
          <span className="sp-toast-text">{t.message}</span>
          {!t.failed && <button type="button" className="sp-toast-undo" onClick={() => revert(t.id)}>Undo</button>}
          <button type="button" className="sp-toast-close" aria-label="Dismiss" onClick={() => (t.failed ? revert(t.id) : void commit(t.id))}>✕</button>
          {!t.failed && <i style={{ animationDuration: `${t.duration ?? 6000}ms` }} />}
        </div>
      ))}
      <p className="sp-sr" role="status">{all.length ? `${all[all.length - 1]!.message}${all[all.length - 1]!.failed ? "" : ". Undo available."}` : ""}</p>
    </section>
  );
}
