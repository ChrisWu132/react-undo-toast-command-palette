# Drag to reorder

**Use it when** people decide the order of a short list (up to about a hundred rows): tasks, menu items, playlist, form fields.

If your project already uses dnd-kit, keep it. This one is for a plain vertical list that should save its order safely, with no extra packages.

**Do not use it** for moving between lists, grids, trees, or thousands of rows.

## Install
Copy `sortable-list.tsx` and `sortable-list.css` into one folder. Needs React 18 or newer, nothing else.

## Use
```tsx
import { SortableList } from "./sortable-list";

<SortableList
  label="Menu items"
  items={items}                       // each needs a unique id
  getLabel={(item) => item.title}     // read out to screen readers
  renderItem={(item) => <span>{item.title}</span>}
  onReorder={async (next) => {
    const res = await fetch("/api/menu/order", {
      method: "PUT", body: JSON.stringify(next.map((i) => i.id)),
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error("save failed");   // the list goes back to the last saved order
    setItems(next);
  }}
/>
```

## Change these
- `onReorder`: your request. Send the whole order, not "move 3 to 1"; it then cannot drift. Throw when it fails.
- `renderItem`, `getLabel`, `label`.
- Colors: `--sp-bg`, `--sp-ink`, `--sp-soft`, `--sp-line`, `--sp-accent`, `--sp-danger`, `--sp-radius`.

## Behaviour
Mouse, finger and pen drag by the grip, so the page still scrolls on a phone. Keyboard: Space or Enter picks up, arrows move, Space drops, Escape cancels. Saves run one at a time and the newest order wins.

## Limits
- Do not put buttons that need dragging inside a row; only the grip drags.
- Next.js pages router: move the CSS import to `_app`.
