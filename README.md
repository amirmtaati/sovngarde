# Sovngarde

_Chart what you learn._

Sovngarde is a local-first dashboard and editor for learning roadmaps. Skills appear as stars, prerequisites connect them, and related skills form constellations. The project targets exploring and authoring roadmaps, tracking progress, attaching references to skills and their parts, and sharing roadmaps without an account.

The home page has a layered starfield, pointer parallax, drifting auroras, and four themes: Frost, Ember, Verdant, and Void. The sky respects your system’s reduced-motion preference. The sky theme selector previews themes for the mounted shell; saved roadmaps restore their configured theme (or their constellation’s accent override) when opened. Open [the interface preview](http://localhost:3000/dev/ui) after starting the dev server to try the glass components.

The home page reads the local IndexedDB library. The data core validates roadmap records, keeps progress separate from the graph, and supports undo for structural edits. A blank template is available to the loader. Open a saved roadmap and choose a constellation to explore its skills and prerequisites. An empty library also offers a sample at [the graph preview](http://localhost:3000/dev/graph). Drag to pan, scroll or pinch to zoom, and use Fit to restore the overview. Focus a star and press an arrow key to move to a neighboring skill. Select a star to inspect it. Hold the star or press and hold Space for 550 ms to advance one step. The progress plaque shows your level and next available skill. Progress changes offer Undo for six seconds. Saved roadmaps keep progress on this device. The sample resets on reload.

Open [System Properties](http://localhost:3000/dev/graph?node=sig000000003) to try the skill panel. Check a part to start learning, expand its resource list, or preview a Markdown note. Finishing all parts offers a mastery shortcut. Choosing **Not started** resets ranks and checkmarks while keeping your notes. On phones, drag or tap the top handle to resize the sheet. Press Escape to return to the selected star.

The Observatory shows your saved roadmaps and their progress. Use each card’s management button to rename, duplicate its structure (without personal progress or notes), or confirm deletion. Browse [templates](http://localhost:3000/templates), preview a template, and add a fresh copy to your library. The built-in catalog currently contains Blank. Select a roadmap to open its Galaxy, where you can pan, zoom, and enter a constellation. Press **Ctrl+K** or **⌘K** to find a roadmap, constellation, or skill. Type **#** before a tag or **>** before an action. Use **[** and **]** to switch constellations, **G** to return to the Galaxy, and **O** for the Observatory.

## Author a roadmap

Open a saved roadmap and select **Edit** (or press **E**). Add a constellation in the Galaxy editor, then open it to create stars. **Add star** places a skill where you click; **Add at center** finds an initial position. Select a star to edit its title, overview, rank, weight, parts, and HTTP(S) references. Use **Connect** to choose a prerequisite and its successor. The connection form also supports cross-constellation edges, recommendations, and minimum prerequisite states. Cyclic prerequisites are rejected.

Use **Select / move** to drag stars or select several with Shift-click, a marquee, or **Ctrl/⌘+A**. Drag any selected star to move the group. Toggle **Snap** and **Grid** independently; hold Alt while dragging to bypass snapping. Use the connection handle on a selected or hovered star to drag a prerequisite to another star, or release in empty sky to name a linked star. Click a line to change its kind or required state. **N** selects the Add tool; double-click empty sky to name a new star and **Shift+Enter** renames a focused star in the canvas. **Ctrl/⌘+D** duplicates selected skills, their parts/references and their internal edges without copying learning progress. **Auto-layout** arranges skills by dependency depth. Press **Ctrl/⌘+Z** to undo and **Ctrl/⌘+Shift+Z** to redo structural edits during the current editor session. Changes save locally to IndexedDB; **Ctrl/⌘+S** flushes pending changes. **Explore** returns to progress tracking. Deleting a skill or its parts may remove corresponding learning progress; structural undo does not restore that progress.

The Galaxy editor supports freeform cluster dragging, arrow-key movement, and numeric positions. Roadmap settings edit title, subtitle, description, theme, prerequisite rules, and label mode; constellation settings edit bounds and appearance and can open a ghost-outline drawing mode. In the skill inspector, use the Markdown preview or expand a reference to edit its type, author, duration, primary/free status and note. Parts and references can be reordered using their drag handles, up/down buttons, or Alt+arrow keys on a focused handle.

## Run locally

Use Node.js 24 and the pnpm version pinned in `package.json`.

```bash
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

## Verify changes

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm validate:content
pnpm build
pnpm exec playwright install --with-deps chromium webkit
pnpm test:e2e
```

The Playwright browser tests run against the production build. GitHub Actions runs these checks on pushes to `main` and on pull requests.

## Repository guide

| Path                  | Contents                                             |
| --------------------- | ---------------------------------------------------- |
| `src/app/`            | Next.js App Router entry points and root layout      |
| `src/components/sky/` | The persistent sky, atmosphere, and theme preview    |
| `src/components/ui/`  | Shared glass buttons and dialogs                     |
| `src/styles/`         | Tailwind CSS v4, design tokens, and theme overrides  |
| `src/lib/motion/`     | Shared animation timings and spring presets          |
| `src/copy/`           | English interface copy                               |
| `src/lib/graph/`      | Prerequisites, progress, layout, and outline parsing |
| `src/lib/schema/`     | Versioned record schemas and bundle validation       |
| `src/lib/storage/`    | IndexedDB repository and transaction logic           |
| `src/stores/`         | Document, progress, UI, and camera state             |
| `content/templates/`  | Validated built-in roadmap templates                 |
| `tests/`              | Vitest component and Playwright browser tests        |

See [SPEC.md](SPEC.md) for product and architecture requirements, [AGENT.md](AGENT.md) for development conventions, and [PROGRESS.md](PROGRESS.md) for milestone status.
