// All four parts on one page, with a server that lives in this file. Turn "Server fails" on and use them again.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CommandPalette } from "../command-palette/command-palette";
import { InlineEdit } from "../inline-edit/inline-edit";
import { SortableList } from "../sortable-list/sortable-list";
import { UndoToaster, undoable } from "../undo-toast/undo-toast";
import "./example.css";

let fails = false;
const save = () => new Promise<void>((done, fail) => setTimeout(() => (fails ? fail(new Error("503")) : done()), 500));

const START = [{ id: 1, title: "Flat white" }, { id: 2, title: "Cardamom bun" }, { id: 3, title: "Soft eggs on rye" }, { id: 4, title: "Rhubarb soda" }];

function App() {
  const [broken, setBroken] = useState(false);
  const [name, setName] = useState("Saturday menu");
  const [items, setItems] = useState(START);
  const [open, setOpen] = useState(false);
  const toggle = () => { fails = !fails; setBroken(fails); };

  const remove = (item: (typeof START)[number]) => {
    const before = items;
    setItems((list) => list.filter((i) => i.id !== item.id));
    undoable({ key: String(item.id), message: `Removed ${item.title}`, commit: save, undo: () => setItems((list) => before.filter((i) => i.id === item.id || list.some((l) => l.id === i.id))) });
  };

  return (
    <main>
      <div className="bar">
        <button onClick={() => setOpen(true)}>Search actions <kbd>Ctrl K</kbd></button>
        <label><input type="checkbox" checked={broken} onChange={toggle} /> Server fails</label>
      </div>
      <h1><InlineEdit label="Menu name" value={name} onSave={async (next) => { await save(); setName(next); }} /></h1>
      <SortableList
        label="Menu items"
        items={items}
        getLabel={(i) => i.title}
        renderItem={(i) => <span className="row">{i.title}<button onClick={() => remove(i)} aria-label={`Remove ${i.title}`}>Remove</button></span>}
        onReorder={async (next) => { await save(); setItems(next); }}
      />
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        commands={[
          { id: "publish", group: "Menu", label: "Publish menu", hint: "Live site", keywords: "deploy ship", run: save },
          { id: "az", group: "Menu", label: "Sort from A to Z", run: () => setItems((l) => [...l].sort((a, b) => a.title.localeCompare(b.title))) },
          { id: "reset", group: "Menu", label: "Put everything back", run: () => setItems(START) },
        ]}
      />
      <UndoToaster />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
