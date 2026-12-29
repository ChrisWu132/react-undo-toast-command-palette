# Command palette

**Use it when** an app has more actions or pages than fit in its menus and people should reach them by typing.

## Install
Copy `command-palette.tsx` and `command-palette.css` into one folder. Needs React 18 or newer, nothing else.

## Use
```tsx
import { useState } from "react";
import { CommandPalette } from "./command-palette";

const [open, setOpen] = useState(false);

<button onClick={() => setOpen(true)}>Search actions</button>   {/* phones have no Cmd+K */}
<CommandPalette
  open={open}
  onOpenChange={setOpen}
  commands={[
    { id: "new", group: "Project", label: "New project", run: () => router.push("/new") },
    { id: "publish", group: "Project", label: "Publish", hint: "Live site", keywords: "deploy ship",
      run: async () => { const r = await fetch("/api/publish", { method: "POST", signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(); } },
  ]}
/>
```

## Change these
- `commands`: yours. `id` must be unique.
- `run`: return a promise to keep the palette open while it works; reject to show the error and let the person retry.
- Give slow requests a timeout, or "Working…" never ends.
- `hotkey` (default `k`), `placeholder`.
- Colors: `--sp-bg`, `--sp-ink`, `--sp-soft`, `--sp-line`, `--sp-accent`, `--sp-danger`, `--sp-radius`.

## Behaviour
Native `<dialog>`: focus stays inside, Escape closes, focus returns where it was. Arrows and Enter choose. Enter pressed repeatedly runs a command once. Enter that only confirms Chinese, Japanese or Korean input runs nothing.

## Limits
- Matching is by words and initials, not typo-tolerant. For thousands of rows, filter on your server.
- Mount one palette per page.
- Next.js pages router: move the CSS import to `_app`.
