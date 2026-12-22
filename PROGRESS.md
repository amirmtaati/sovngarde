# Sovngarde progress

- [x] M0 Scaffold — Next.js, strict TypeScript, Tailwind tokens, lint/test/CI, fonts, theme switching, empty SkyShell.
- [x] M1 Atmosphere — starfield, aurora, vignette, noise, parallax, reduced motion, glass primitives, and `/dev/ui`.
- [x] M2 Data core — schemas, migrations, repository, stores, graph logic with tests, and template loader.
- [x] M3 Graph renderer — graph canvas, camera, node and edge states, labels, semantic zoom, and minimap.
- [x] M4 Explore interactions — selection, tooltips, hold-to-advance, unlock cascade, plaque, undo, and keyboard navigation.
- [x] M5 Node panel — drawer/sheet, parts, references, notes, and deep links.
- [x] M6 Navigation — Observatory, Galaxy, camera choreography, rail, breadcrumb, and command palette.
- [x] M7 Editor — tools, graph editing, inspector, undo/redo, auto-layout, and settings dialogs.
- [ ] M8 Import/Export/Share — bundles, outline import, share viewer, poster export, and templates including ML.
- [ ] M9 Polish — optional sound, high contrast, responsive, accessibility and performance passes, and copy.
- [ ] M10 Release — docs, attribution, end-to-end checks, Lighthouse performance budgets, and offline caching.

## Decisions

- The product, app package, and repository use the Sovngarde name.
- M0 theme selection previews a theme for the mounted shell. Persistent appearance settings can build on it in a later milestone.
- Fonts are installed from pinned Fontsource packages and bundled with `next/font/local`. The build and browser serve them without a remote font fetch.
- Empty feature directories and commands that require the data core or templates will be added with those milestones.

## M0 dependencies

- Next.js, React, and React DOM provide the App Router and rendering runtime.
- Tailwind CSS, its PostCSS plugin, and PostCSS compile token-driven styles.
- Motion provides the shared reduced-motion policy for the shell.
- Fontsource provides the three licensed variable fonts.
- TypeScript and the Node/React type packages enable strict type checking.
- Biome checks source style and lint rules.
- Vitest, Testing Library (React and DOM), and jsdom run the component smoke test.
- Playwright verifies the production build in Chromium and WebKit.

## M0 verification

Frozen install, typecheck, lint, component tests, and production build passed.
The end-to-end theme smoke test passed in Chromium and WebKit.

## M1 atmosphere

- The persistent shell renders a Canvas 2D starfield, two CSS auroras, vignette, and original noise texture. Pointer parallax is active with motion enabled, and camera-driven parallax belongs to M3.
- The `/dev/ui` route previews the glass surface, button states, and a keyboard-operable modal.
- Radix Dialog supplies focus containment, Escape dismissal, and focus restoration for the modal.
- The frozen install, typecheck, lint, Vitest, production build, and all six Chromium and WebKit checks passed. Browser layout checks covered 360, 768, 1280, and 1920 px.

## M2 data core

- Version 1 is the first persisted format. The migration entry point validates current records and blocks unknown future versions without rewriting them. Parts and references are embedded in their parent record. Progress uses the compound roadmap and node key.
- IndexedDB writes keep structure and progress separate. Structure edits use optimistic roadmap revisions, progress uses record timestamps, and deletes prune incident data and record tombstones. An explicit replacement or roadmap deletion stores a snapshot with 30-day expiry. The restore interface comes with the data-management screen.
- The home page observes the local library through Dexie's live queries. An active roadmap session debounces saves and attempts an early flush when the browser hides or unloads the page. IndexedDB completion on unload depends on browser lifecycle.
- Graph calculations use the scoring rule in SPEC §12 for “Next up.” Auto-layout expands bounds when needed to preserve spacing. Graph data, layout, and navigation logic are ready for M3.
- The built-in loader validates the Blank template and assigns fresh IDs and origin metadata on copy. The demo, ML content, and scheduled link checks come with the template milestone.

### M2 dependencies

- Zod validates record, graph, progress and template boundaries.
- Dexie provides typed IndexedDB queries, live library updates, and transactions.
- Zustand and Immer manage independent document, progress, UI, and camera stores. Zundo tracks document edits.
- Nano ID creates 12-character IDs for template copies.
- Fake IndexedDB runs repository tests in Node. tsx runs TypeScript content scripts through the Node loader.

### M2 verification

Frozen install, typecheck, lint, 16 Vitest tests, content validation, link check, production build, and eight Playwright tests across Chromium and WebKit passed. Blank has no outbound references.

## M3 graph renderer

- Saved roadmaps open a constellation list and a read-only SVG graph. The home page also links to a standalone Signals and Systems sample at `/dev/graph`.
- Skill shapes, rings, rank pips, prerequisite lines, and recommendation dashes reflect roadmap data. Zoom controls label density and line detail. Dense scenes cull offscreen nodes and edges.
- The camera supports pointer pan, wheel and pinch zoom, keyboard focus, fit, and a draggable desktop minimap. Motion values update the camera transform and starfield parallax. Reduced motion uses immediate positioning with a short opacity transition.
- The `@use-gesture/react` dependency handles drag, wheel, and pinch input.
- Verification passed for type checking, lint, template validation, the production build, 19 unit tests, and 16 browser checks across Chromium and WebKit.

## M4 Explore interactions

- Added hover previews, persistent selection, prerequisite navigation, pointer and keyboard holds, unlock feedback, mastery sparks, the level plaque, Next up, and six-second undo.
- A single-rank skill starts on the first hold and reaches mastery on the second. Multi-rank skills gain one rank per hold. Enter on the selected skill’s action provides an immediate keyboard alternative.
- Stored roadmaps advance inside an IndexedDB transaction. Undo restores the previous record and detects intervening progress edits. The sample keeps changes for the current visit.
- The compact selection card supports exploration now. M5 expands it into the full node panel with parts, references, and notes.

## M5 Skill panel

- Select a star or open its validated node URL to focus the camera and inspect the skill. Previous and next follow prerequisite order within the constellation. The desktop drawer becomes a three-height sheet on phones.
- Status, rank, and checklist changes use the same transaction and undo path as hold-to-advance. The first check starts a skill. Completion prompts for mastery. Resetting progress clears rank and checkmarks and preserves notes.
- Notes autosave after 300 ms of idle time and flush on blur. The sample keeps notes in memory. Saved roadmaps use IndexedDB. Strict locks still allow taking notes.
- Added react-markdown for formatted overviews and note previews, and rehype-sanitize to filter untrusted markup. External links use HTTP(S) only. Remote images are suppressed.
- The System Properties sample includes a checklist with MIT OpenCourseWare and SciPy references.
- Verified typecheck, lint, production build, template validation, 23 unit tests, and 24 browser tests in Chromium and WebKit. Inspected layouts at 360, 768, 1280 and 1920 px. Both sample reference URLs returned HTTP 200.

## M6 Navigation increment

- The Observatory shows miniature skill maps and roadmap progress. The creation dialog saves a named roadmap from Blank with the selected theme and prerequisite mode.
- The Galaxy uses an interactive SVG camera, golden-angle placement for default cluster positions, and saved positions when available. Cluster art reflects real skills and progress. Opening a cluster zooms into it when motion is enabled.
- Roadmap views include breadcrumbs, a collapsible constellation rail, and keyboard navigation. The command palette uses cmdk for keyboard-driven fuzzy search and selection, with tag and action filters. Skill results open the existing node panel using a deep link.
- M6 work still includes the template gallery, roadmap card menus, and the full Observatory and constellation-to-constellation camera choreography. Editor actions belong to their corresponding features.
- Verified 24 unit tests and 28 Chromium and WebKit checks, plus type checking, lint, template validation, and a production build. Reviewed the navigation at 360, 768, 1280, and 1920 px.

## M6 Observatory management and template discovery

- The Observatory now shows a built-in template strip and opens a static template gallery and preview route. Templates are copied into the local library with fresh IDs and origin metadata; the create dialog can select any registered template.
- Each saved roadmap has a keyboard-accessible management dialog with rename, duplicate and confirmed delete. Rename and delete use the revision captured when opening the dialog to reject intervening structural edits. Delete uses the existing transactional snapshot and tombstone path.
- Decision: duplication copies structure only, including the template origin, with fresh IDs for roadmap, constellations, skills, edges, parts and resources. Personal progress and notes are not copied. The preview is a read-only miniature of the actual graph, not a full interactive constellation screen.
- No new project dependencies. The gallery currently contains Blank only; the ML and Getting Started content, export/share actions and full route-driven camera choreography remain outstanding. At that increment, M6 remained unchecked and M7 had not been started.
- Verification: frozen install, typecheck, lint, 25 Vitest tests, template validation, link check (Blank has no references), production build, and all 15 Chromium browser tests passed. Reviewed the Observatory and template preview at 360, 768, 1280 and 1920 px with no horizontal overflow. The existing Fit test now compares numeric transform components within 1e-6 rather than requiring identical floating-point strings.
- Browser limitation: the official Playwright browser download returned HTTP 403 in this environment. Chromium tests used a temporary Chromium 158 executable outside the repository; WebKit was not available for local verification. CI still runs the full Chromium and WebKit matrix.
- Browser compatibility fix: replaced both uses of `Map.groupBy` in the Galaxy layout with a local typed grouping helper. A regression test reproduces the older-browser failure and verifies populated and empty constellations with the API unavailable. Typecheck, lint, all 26 tests and production build passed; browser E2E was not rerun for this fix.

## M6 Navigation completion

- A persistent navigation coordinator now handles roadmap card entry, Galaxy and rail navigation, breadcrumbs, keyboard shortcuts, the command palette and cross-constellation prerequisite links. Graph cameras zoom out on departure and zoom in or out from the relevant cluster on arrival; the starfield follows the existing camera parallax. Pending departures can be interrupted without an old navigation firing later. Reduced-motion navigation is immediate.
- Decision: staged camera moves between route-mounted SVG scenes rather than exact shared-element matching across two distinct SVG coordinate systems. Exact miniature-to-full-graph morph and additional transition polish remain M9 work. Full interactive template previews and export/share card actions remain with M8.
- Fixed a deep-link readiness race by observing the actual graph-ready attribute instead of depending on ResizeObserver callback order.
- Verification: typecheck, lint, 26 Vitest tests, build, and all 15 Chromium browser tests passed (including the non-reduced-motion Galaxy/palette/rail flow). WebKit unavailable in this environment.

## M7 Roadmap authoring increment

- Added a lazy-loaded editor for saved roadmaps. Edit/Explore mode is a per-roadmap UI preference, with a URL override and E shortcut. Documents remain in IndexedDB, separate from learning progress.
- Galaxy authoring creates, renames, reorders and deletes constellations. Roadmap settings update title, theme metadata, prerequisite mode and label preference. Skill authoring supports click-to-place and initial automatic placement, selection, pointer drag, keyboard nudges, coordinate inputs, auto-layout, and confirmed deletion.
- The inspector edits skill metadata and parts, adds/removes HTTP(S) references on skills and parts, and creates/removes dependency edges including cross-constellation connections, recommendations and minimum state. A cycle, duplicate or self-connection is rejected before saving. Undo/redo uses the existing 50-entry Zundo structure history; each operation is flushed through the revision-checked repository and errors surface in the editor.
- Decisions: the editor uses a separate SVG scene (no heavyweight graph dependency), a persistent inspector column, and a compact skill list as a keyboard/touch alternative to graph selection. Galaxy editing initially uses constellation forms and ordering rather than freeform cluster drag. Undo/redo is scoped to the open editor route; deleted skill/part progress is not restored by structural undo. Mode preference is the only new localStorage data.
- Remaining M7: marquee and multi-selection, duplication and edge handles, drag/reorder and complete reference properties, inline renaming and remaining shortcut parity, full galaxy map drag, persisted appearance integration, editor culling/gesture/performance and accessibility polish. Outline import and export/share belong to M8. M7 remains unchecked.
- No new project dependencies.
- Verification: frozen install, typecheck, lint, 28 Vitest tests, template validation, production build, and all 16 Chromium browser tests passed. The new browser flow covers creation, connections and cycle rejection, part references, undo/redo, pointer drag, keyboard nudge, auto-layout and reload persistence. Checked editor overflow at 360, 768, 1280 and 1920 px and visually inspected the desktop screenshot. Chromium 158 was unpacked temporarily outside the repository; WebKit was not run locally.

## M7 Advanced editing

- Group selection supports Shift-click, marquee drag, Select all and Ctrl/⌘+A. Selected stars move as one transaction, respecting world bounds and grid snapping; Alt bypasses snap, grid and snap are independent, and nearby centers display alignment guides. Duplication assigns new node, nested part, resource and edge IDs, copying internal edges only and excluding learning progress. Group deletion is confirmed and undoable as structure.
- Added direct connection handles with a ghost line and live cycle/duplicate/self validation, plus inline name entry when dropping on empty sky. Edge hit areas support direct selection and kind/minimum-state editing; changing recommends to requires is cycle checked. Click-to-place and in-canvas renaming use a cancellable name form. Keyboard shortcuts support selection, duplication, deletion, saving and in-canvas rename.
- References now have editable URL/type/title/author/minutes/free/primary/note, with live HTTP(S) validation in the expanded form and exactly one or no primary reference. Parts/references reorder through native drag handles, adjacent buttons, or Alt+arrow; skill body includes the existing sanitized Markdown preview.
- Galaxy clusters can be dragged, nudged by keyboard, or positioned numerically in raw world coordinates. Reset returns to automatic positions. Roadmap and constellation settings use accessible dialogs; title, subtitle, description, theme, lock/labels, blurb, glyph, theme accent, world size, and ghost outline are editable. Shrinking bounds clamps existing node and outline positions. The saved roadmap theme and known constellation accent now drive the persistent shell.
- Decisions: retained the responsive top toolbar and inspector with a keyboard-friendly skill list instead of the exact bottom dock/overlay sketches. Group movement uses any selected star as the handle; name entry is an in-canvas overlay rather than precisely anchored to a star. All destructive skill/part removals request confirmation because undo restores structure only. Roadmap deletion remains in the Observatory management dialog. Glyph metadata is stored, but additional icon artwork is not introduced. The editor performs basic offscreen culling and updates SVG camera transforms without per-pointer React camera state. Full gesture parity (pinch/inertia), performance/a11y audit, transition/glyph/visual refinement are M9 polish; edge curvature is v1.1. Outline importing remains M8.
- No new dependencies or storage-schema changes.
- Core M7 exit criteria are now satisfied, superseding the initial editor increment above; the remaining refinements are recorded for M8/M9 and v1.1.
- Verification: typecheck, lint, all 32 Vitest tests, template validation, production build and all 18 Chromium end-to-end tests passed. Browser coverage includes new selection, movement, duplication, edge handles and settings workflows, reference editing, reload persistence and responsive overflow at 360, 768, 1280 and 1920 px. Desktop editor screenshots were inspected; WebKit was not run locally.
