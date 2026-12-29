"use client";
// Solid Parts: drag to reorder. One file, React only. Mouse, touch, pen and keyboard.
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./sortable-list.css";

type Id = string | number;
export type Move<T> = { item: T; from: number; to: number };
export type SortableListProps<T extends { id: Id }> = {
  items: T[];
  /** Plain name of an item, read out to screen readers. */
  getLabel: (item: T) => string;
  renderItem?: (item: T) => ReactNode;
  /** Save the new order. Throw (or reject) and the list goes back to the last saved order. */
  onReorder: (next: T[], move: Move<T>) => void | Promise<unknown>;
  label?: string;
};

const moved = <T,>(list: T[], from: number, to: number) => {
  const next = list.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};
const same = (a: Id[], b: Id[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SortableList<T extends { id: Id }>({ items, getLabel, renderItem, onReorder, label = "Sortable list" }: SortableListProps<T>) {
  const propIds = items.map((i) => i.id);
  const [order, setOrder] = useState<Id[]>(propIds);
  const [grabbed, setGrabbed] = useState<Id | null>(null); // keyboard
  const [drag, setDrag] = useState<{ id: Id; from: number; to: number; dy: number; step: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [said, setSaid] = useState("");

  const list = useRef<HTMLOListElement>(null);
  const byId = new Map(items.map((i) => [i.id, i]));
  const latest = useRef({ byId, onReorder });
  latest.current = { byId, onReorder };
  const saved = useRef<Id[]>(propIds); // last order the server accepted
  const before = useRef<Id[]>(propIds); // order when the keyboard grab started
  const queued = useRef<{ ids: Id[]; move: Move<T> } | null>(null);
  const inFlight = useRef(false);
  const endDrag = useRef<((commit: boolean) => void) | null>(null);

  // The parent added, removed or reordered items.
  const propKey = JSON.stringify(propIds);
  const seenKey = useRef(propKey);
  if (seenKey.current !== propKey) {
    seenKey.current = propKey;
    const merge = (ids: Id[]) => [...ids.filter((id) => byId.has(id)), ...propIds.filter((id) => !ids.includes(id))];
    if (inFlight.current || grabbed !== null || drag) {
      saved.current = merge(saved.current);
      setOrder(merge);
    } else {
      saved.current = propIds;
      setOrder(propIds);
    }
  }
  const ids = order.filter((id) => byId.has(id));

  // One save at a time, newest order wins, so a slow request can never undo a later one.
  async function flush() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    while (queued.current) {
      const { ids: next, move } = queued.current;
      queued.current = null;
      try {
        await latest.current.onReorder(next.map((id) => latest.current.byId.get(id)!).filter(Boolean), move);
        saved.current = next;
      } catch (e) {
        console.error(e);
        queued.current = null;
        setOrder(saved.current);
        setGrabbed(null);
        setError("Could not save the new order. It was put back.");
        setSaid("Could not save. The order was put back.");
      }
    }
    inFlight.current = false;
    setSaving(false);
  }
  function commit(next: Id[], id: Id) {
    setOrder(next);
    const target = queued.current?.ids ?? saved.current;
    if (same(next, target)) return;
    setError("");
    queued.current = { ids: next, move: { item: byId.get(id)!, from: target.indexOf(id), to: next.indexOf(id) } };
    void flush();
  }

  // Slide rows from where they were to where they are now.
  const tops = useRef(new Map<string, number>());
  const rows = () => Array.from(list.current?.children ?? []) as HTMLElement[];
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    for (const row of rows()) {
      const key = row.dataset.key!;
      const top = row.offsetTop;
      const old = tops.current.get(key);
      if (old !== undefined && old !== top && !drag && !calm()) {
        row.animate([{ transform: `translateY(${old - top}px)` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
      next.set(key, top);
    }
    tops.current = next;
    // Moving a node can drop focus; keep it on the handle you are holding.
    if (grabbed !== null) {
      const handle = list.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(String(grabbed))}"] .sp-sort-handle`);
      if (handle && document.activeElement !== handle) handle.focus();
    }
  });
  useEffect(() => () => endDrag.current?.(false), []);

  const name = (id: Id) => (byId.has(id) ? getLabel(byId.get(id)!) : "");
  const place = (i: number) => `position ${i + 1} of ${ids.length}`;

  function toggle(id: Id) {
    setError("");
    if (grabbed === null) {
      before.current = ids;
      setGrabbed(id);
      setSaid(`Picked up ${name(id)}, ${place(ids.indexOf(id))}. Up and down arrows move it, space drops it, escape cancels.`);
    } else {
      setGrabbed(null);
      setSaid(`Dropped ${name(id)} at ${place(ids.indexOf(id))}.`);
      commit(ids, id);
    }
  }

  function onKeyDown(e: KeyboardEvent, id: Id) {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) toggle(id);
    } else if (grabbed === id && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const from = ids.indexOf(id);
      const to = Math.max(0, Math.min(ids.length - 1, from + (e.key === "ArrowUp" ? -1 : 1)));
      if (to === from) return;
      setOrder(moved(ids, from, to));
      setSaid(`${name(id)}, ${place(to)}.`);
    } else if (grabbed === id && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setGrabbed(null);
      setOrder(before.current);
      setSaid(`Cancelled. ${name(id)} is back at ${place(before.current.indexOf(id))}.`);
    }
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>, id: Id) {
    if (e.button !== 0 || endDrag.current || grabbed !== null || ids.length < 2) return;
    const handle = e.currentTarget;
    const pointer = e.pointerId;
    const from = ids.indexOf(id);
    const all = rows();
    const boxes = all.map((r) => ({ top: r.offsetTop, height: r.offsetHeight }));
    const me = boxes[from]!;
    const gap = boxes.length > 1 ? boxes[1]!.top - boxes[0]!.top - boxes[0]!.height : 0;
    const startY = e.clientY;
    const startTop = list.current!.getBoundingClientRect().top;
    let lastY = e.clientY;
    let to = from;
    let frame = 0;
    handle.setPointerCapture(pointer);
    setError("");

    const update = () => {
      // Measuring against the list keeps the math right while anything scrolls.
      const dy = lastY - startY - (list.current!.getBoundingClientRect().top - startTop);
      const centre = me.top + me.height / 2 + dy;
      to = boxes.reduce((n, box, i) => (i !== from && box.top + box.height / 2 < centre ? n + 1 : n), 0);
      setDrag({ id, from, to, dy, step: me.height + gap });
    };
    const scroll = () => {
      const edge = 56;
      const speed = lastY < edge ? -10 : lastY > window.innerHeight - edge ? 10 : 0;
      if (speed && Math.abs(lastY - startY) > 8) {
        window.scrollBy({ top: speed, behavior: "instant" });
        update();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onMove = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      lastY = ev.clientY;
      update();
    };
    const finish = (keep: boolean) => {
      endDrag.current = null;
      cancelAnimationFrame(frame);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onCancel);
      handle.removeEventListener("lostpointercapture", onCancel);
      window.removeEventListener("keydown", onEsc, true);
      setDrag(null);
      if (!keep || to === from) return;
      const next = moved(ids, from, to);
      tops.current.clear(); // the rows are already where they are going
      setSaid(`${name(id)} moved to ${place(to)}.`);
      commit(next, id);
    };
    const onUp = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      lastY = ev.clientY; // the release point decides, even if the last move never arrived
      update();
      finish(true);
    };
    const onCancel = (ev: globalThis.PointerEvent) => ev.pointerId === pointer && finish(false);
    const onEsc = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onCancel);
    handle.addEventListener("lostpointercapture", onCancel);
    window.addEventListener("keydown", onEsc, true);
    endDrag.current = finish;
    update();
    frame = requestAnimationFrame(scroll);
  }

  return (
    <div className="sp-sort" aria-busy={saving}>
      <ol ref={list} aria-label={label} data-dragging={drag ? "" : undefined}>
        {ids.map((id, i) => {
          const item = byId.get(id)!;
          let shift = 0;
          if (drag) {
            if (id === drag.id) shift = drag.dy;
            else if (i > drag.from && i <= drag.to) shift = -drag.step;
            else if (i < drag.from && i >= drag.to) shift = drag.step;
          }
          return (
            <li key={id} data-key={id} data-active={drag?.id === id || grabbed === id || undefined} style={shift ? { transform: `translateY(${shift}px)` } : undefined}>
              <button
                type="button"
                className="sp-sort-handle"
                aria-label={`Reorder ${getLabel(item)}`}
                aria-pressed={grabbed === id}
                onKeyDown={(e) => onKeyDown(e, id)}
                onKeyUp={(e) => e.key === " " && e.preventDefault()}
                onClick={(e) => e.detail === 0 && toggle(id)}
                onPointerDown={(e) => onPointerDown(e, id)}
                onBlur={(e) => {
                  const handle = e.currentTarget;
                  // Tabbing or clicking away drops it where it is.
                  requestAnimationFrame(() => {
                    if (grabbed === id && handle.isConnected && document.activeElement !== handle) toggle(id);
                  });
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01" /></svg>
              </button>
              <div className="sp-sort-body">{renderItem ? renderItem(item) : getLabel(item)}</div>
              <span className="sp-sort-pos" aria-hidden="true">{(drag?.id === id ? drag.to : i) + 1}</span>
            </li>
          );
        })}
      </ol>
      <p className="sp-sort-status" data-error={error ? "" : undefined}>{error || (saving ? "Saving order…" : "")}</p>
      <p className="sp-sr" aria-live="assertive">{said}</p>
    </div>
  );
}
