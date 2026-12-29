# Undo toast

**Use it when** a person removes, archives or sends something and you would otherwise show "Are you sure?". The screen changes at once; the real action waits until Undo is no longer possible.

**Do not use it** when the action must reach the server immediately (payments, permissions, anything another person sees right away).

## Install
Copy `undo-toast.tsx` and `undo-toast.css` into one folder. Needs React 18 or newer, nothing else.

## Use
```tsx
import { UndoToaster, undoable } from "./undo-toast";

// once, near the root
<UndoToaster />

// where you delete
function remove(file: FileRow) {
  setFiles((list) => list.filter((f) => f.id !== file.id));            // 1. take it off screen
  undoable({
    key: file.id,                                                      // a double click acts once
    message: `Deleted ${file.name}`,
    commit: async () => {                                              // 2. runs once, later
      const res = await fetch(`/api/files/${file.id}`, { method: "DELETE", keepalive: true });
      if (!res.ok) throw new Error("delete failed");                   // required, or failure looks like success
    },
    undo: () => setFiles((list) => [...list, file].sort(byDate)),      // 3. put it back
  });
}
```

## Change these
- `commit`: your real request. Keep `keepalive: true` so it survives the person leaving the page, and throw when it fails.
- `undo`: restore your own state. It also runs when `commit` throws.
- `duration` (ms, default 6000), `failedMessage`.
- Colors: `--sp-toast-bg`, `--sp-toast-ink`, `--sp-toast-accent`, `--sp-radius`.

## Behaviour
- The clock stops while the pointer or keyboard focus is on a toast, and while the tab is hidden.
- Ctrl or Cmd + Z undoes the newest toast, except while typing in a field.
- On `pagehide` every pending action runs.

## Limits
- If the browser is killed before the clock runs out, `commit` never runs: the item is still there next time. Nothing is lost, but it was not deleted.
- Next.js pages router: move the CSS import to `_app`.
