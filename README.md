# React undo toast, command palette, inline edit and sortable list

Four React components that still behave when a request fails or someone clicks twice. No Tailwind, no dependencies except React.

- **What it is:** one `.tsx` and one `.css` file per part. Copy a folder and it is yours.
- **Free here:** an undo toast in place of "Are you sure?", a command palette (Cmd+K or Ctrl+K), a title you edit in place, and a drag and drop list to reorder items.
- **Install:** copy the folder of the part you want into your project. React 18 or newer. To try all four: `npm install`, then `npm run dev`.
- **Paid, $49 once:** a resumable file upload with its server, a date range booking with a PostgreSQL rule against double booking, and browser tests for all six parts.
- **Where:** https://anvolworks.com/kits/solid-parts/?ref=github-react-undo-toast-command-palette&from=github

![Undo toast after removing an item, the command palette, and a title that could not be saved with Retry and Discard](docs/undo-palette-retry.png)

Pictures of the example in this repository. On the right the server is failing: the typed text stays, with Retry and Discard.

## Try to break them

```bash
git clone https://github.com/ChrisWu132/react-undo-toast-command-palette.git
cd react-undo-toast-command-palette
npm install
npm run dev
```

Open the address it prints. Tick "Server fails" and use the parts again.

| Part | The usual failure | What this one does |
|---|---|---|
| [Undo toast](undo-toast/README.md) | The row is gone, the delete failed, nobody knows | Deletes after the undo window, once. If that fails, the row comes back |
| [Command palette](command-palette/README.md) | Enter pressed twice publishes twice | Runs once, stays open while it works, keeps the error on screen to retry |
| [Inline edit](inline-edit/README.md) | The save fails and the typed text is gone | Keeps the text, with Retry |
| [Sortable list](sortable-list/README.md) | The save fails but the screen shows the new order | Puts the old order back and says so |

All four work from the keyboard and on a phone 390 pixels wide.

## Use one

Copy `undo-toast/` into your components, then:

```tsx
import { UndoToaster, undoable } from "./undo-toast/undo-toast";

<UndoToaster />   // once, near the root

function remove(file) {
  setFiles((list) => list.filter((f) => f.id !== file.id));   // take it off the screen
  undoable({
    key: file.id,                                             // a double click acts once
    message: `Deleted ${file.name}`,
    commit: async () => {                                     // runs once, after the undo window
      const res = await fetch(`/api/files/${file.id}`, { method: "DELETE", keepalive: true });
      if (!res.ok) throw new Error("delete failed");
    },
    undo: () => setFiles((list) => [...list, file]),
  });
}
```

The `README.md` in each folder has the example, the props and the limits of that part.

**With Claude Code, Codex or Cursor**, put the folder in your project and say:

> Read undo-toast/README.md and use it for every delete button that asks "Are you sure?".

Two rules for whoever wires them up:

- `commit`, `run`, `onSave` and `onReorder` must **throw when the request fails**. `fetch` does not throw on a 500, so check `res.ok`.
- Give requests a timeout, such as `AbortSignal.timeout(10000)`.

Colors are CSS variables you can set on any parent: `:root { --sp-accent: #0f766e; --sp-radius: 6px; }`

## When something else is better

- **You drag between lists, in grids or in trees:** use [dnd-kit](https://github.com/clauderic/dnd-kit). This list is one plain column of up to about a hundred rows.
- **You search thousands of commands or want typo tolerance:** use [cmdk](https://github.com/pacocoursey/cmdk) with your own search.
- **You only need notifications:** [Sonner](https://github.com/emilkowalski/sonner) is free and well known. This toast is for actions that can be undone.
- **The action must reach the server at once,** such as a payment: do not use an undo window.

## What was tested

React 19 and 18, in Chromium and WebKit, with Playwright. **Not tested:** Firefox, real phones, screen reader software.

## License

You may use these components, changed or not, in any number of products for yourself or for clients, and you may sell those products. No credit is needed. You may not sell or give away the components themselves as a template or a component library. This is not an open source license: see [LICENSE.txt](LICENSE.txt), which also covers the paid parts that are not in this repository.

Made by Anvol, Inc. Questions: open an issue, or chris@anvol.dev.
