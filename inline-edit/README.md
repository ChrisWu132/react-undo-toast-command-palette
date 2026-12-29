# Edit in place

**Use it when** a single line (a title, a name, a label) is changed often enough that opening a form is a nuisance.

**Do not use it** for long text, or for several fields that must be saved together.

## Install
Copy `inline-edit.tsx` and `inline-edit.css` into one folder. Needs React 18 or newer, nothing else.

## Use
```tsx
import { InlineEdit } from "./inline-edit";

<h1>
  <InlineEdit
    label="Project name"
    value={project.name}
    onSave={async (name) => {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH", body: JSON.stringify({ name }),
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error("save failed");
      setProject({ ...project, name });
    }}
  />
</h1>
```

## Change these
- `onSave`: your request. Throw when it fails, and give it a timeout.
- `label`: what is being edited; screen readers and the empty-value message use it.
- `required` (default true), `maxLength`.
- Colors: `--sp-bg`, `--sp-ink`, `--sp-soft`, `--sp-line`, `--sp-accent`, `--sp-danger`, `--sp-radius`. Text size comes from the parent.

## Behaviour
Enter or clicking away saves, Escape cancels. Unchanged text is not sent. If saving fails, the typed text stays with Retry and Discard. Enter that only confirms Chinese, Japanese or Korean input does not save.

## Limits
- The draft is lost if the page is closed before saving.
- Next.js pages router: move the CSS import to `_app`.
