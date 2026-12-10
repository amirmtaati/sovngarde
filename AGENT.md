# AGENT.md — Constellate

Instructions for any coding agent working in this repository. Read this file fully, then read `SPEC.md` before writing code. `SPEC.md` is the source of truth for *what* to build; this file is the source of truth for *how* to work.

---

## 1. Project in one paragraph

**Constellate** is a web dashboard and editor for skill trees and learning roadmaps. Skills are stars, prerequisites are lines, and each skill group is a constellation on a night sky. The look and feel are inspired by the constellation-based perk screen of classic fantasy RPGs: dark sky, glowing nodes, lines that light up as you progress, a camera that flies between constellations. Users can **explore/track** a roadmap and **edit/author** full roadmaps (for example an ML roadmap), attaching reference links to every skill and to its sub-parts. Local-first, no account required.

## 2. Stack (do not substitute without asking)

| Concern | Choice |
|---|---|
| Framework | Next.js (latest stable, App Router), React (latest stable) |
| Language | TypeScript, `strict: true`, `noUncheckedIndexedAccess: true` |
| Styling | Tailwind CSS v4 with CSS-variable design tokens; Radix primitives; shadcn/ui as a *starting point* only (restyle everything to the design system) |
| Animation | `motion` (the Framer Motion successor) for UI and camera; CSS for micro-states; Canvas 2D for starfield and sparks |
| State | Zustand + Immer; `zundo` for undo/redo |
| Persistence | Dexie (IndexedDB) behind a repository interface |
| Validation | Zod at every trust boundary (import, URL share, storage load, forms) |
| Graph rendering | Hand-built SVG layers + custom camera (no heavy graph libraries) |
| Gestures | `@use-gesture/react` |
| Command palette | `cmdk` |
| Markdown | `react-markdown` + `rehype-sanitize` |
| Compression for share links | `lz-string` |
| IDs | `nanoid` (12 chars) |
| Tests | Vitest (unit), Testing Library (components), Playwright (e2e) |
| Lint/format | Biome (preferred) or ESLint + Prettier — pick one, configure once |
| Package manager | pnpm |

At project start, check the latest stable versions of Next.js, React, Tailwind and `motion`, and follow their *current* docs rather than memory. Do not downgrade to older patterns (no Pages Router, no `getServerSideProps`, no `tailwind.config.js` if v4 CSS config is available).

## 3. Commands

```bash
pnpm install
pnpm dev            # next dev (Turbopack)
pnpm typecheck      # tsc --noEmit
pnpm lint           # biome check . (or eslint)
pnpm test           # vitest run
pnpm test:e2e       # playwright test
pnpm build          # next build
pnpm check:links    # scripts/check-links.ts — verifies template URLs (network)
pnpm validate:content # validates content/templates/*.json against Zod schemas
```

A change is not done until `typecheck`, `lint`, `test` and `build` all pass.

## 4. Repository layout

```
.
├── AGENT.md
├── SPEC.md
├── PROGRESS.md                 # you maintain this (see §9)
├── content/
│   └── templates/              # built-in roadmaps as validated JSON (ml-roadmap.json, ...)
├── public/
│   ├── fonts/                  # self-hosted if not using next/font
│   └── textures/               # noise.png, vignette, etc. (original art only)
├── scripts/
│   ├── check-links.ts
│   └── validate-content.ts
├── src/
│   ├── app/                    # routes (see SPEC §8)
│   ├── components/
│   │   ├── sky/                # Starfield, Aurora, SkyShell, Vignette
│   │   ├── graph/              # GraphCanvas, NodeGlyph, EdgePath, Camera, Minimap
│   │   ├── hud/                # TopBar, Plaque, ZoomControls, Legend, Toasts
│   │   ├── panels/             # NodePanel, ResourceList, PartsChecklist, Inspector
│   │   ├── editor/             # Toolbar, Marquee, ConnectHandle, OutlineImporter
│   │   ├── library/            # RoadmapCard, MiniConstellation
│   │   └── ui/                 # design-system primitives (Button, Dialog, Tooltip, ...)
│   ├── lib/
│   │   ├── graph/              # PURE logic: unlock, progress, cycles, layout, selectors
│   │   ├── schema/             # Zod schemas + TS types + migrations
│   │   ├── storage/            # repository interface + Dexie implementation
│   │   ├── share/              # encode/decode share links, import/export bundles
│   │   ├── motion/             # tokens, variants, springs, useReducedMotionSafe
│   │   └── utils/
│   ├── stores/                 # zustand stores (document, progress, ui, camera)
│   ├── styles/                 # globals.css, tokens.css, themes.css
│   └── copy/                   # all user-facing strings (en.ts)
└── tests/
    ├── e2e/
    └── fixtures/
```

## 5. Architecture rules

1. **Pure logic lives in `src/lib/graph` and has no React/DOM imports.** Unlock rules, progress math, cycle detection, auto-layout, outline parsing — all unit-tested.
2. **Structure and progress are separate.** A roadmap's structure (nodes, edges, resources) and a user's progress (status, rank, parts done, notes) are different tables. Never store progress inside node objects.
3. **Derived state is derived.** `effectiveState` (locked/available/in_progress/mastered) is computed via selectors, never persisted.
4. **Components are dumb.** They read through selectors and dispatch actions. No business rules in JSX.
5. **One persistent shell.** `SkyShell` (starfield, aurora, camera, HUD frame) is mounted in the root layout and never unmounts between routes, so transitions are continuous. Route changes drive camera moves.
6. **Validate at boundaries.** Anything from IndexedDB, files, URLs or the clipboard is parsed with Zod before it touches a store. Schemas are versioned (`schemaVersion`) with explicit migrations.
7. **Server vs client.** Pages and templates that can be static are Server Components / SSG (`generateStaticParams`). Everything interactive is a Client Component under a clear boundary. Never import Dexie or `window` in a Server Component.
8. **Editor code is lazy.** Load editor-only modules with `next/dynamic` so Explore mode stays light.

## 6. Coding conventions

- No `any`. Use `unknown` + narrowing or Zod inference (`z.infer`). No non-null `!` assertions without a comment justifying them.
- Named exports only (except Next.js route files).
- File names `kebab-case.ts(x)`; components `PascalCase`; hooks `useThing`.
- Prefer `type` for data shapes, `interface` only for extendable contracts (e.g. `Repository`).
- Functions that mutate state are named as actions (`addNode`, `setNodeStatus`) and live in stores, not components.
- Keep components under ~200 lines; extract hooks and subcomponents.
- Comments explain *why*, not *what*.
- No hard-coded user-facing strings in components — import from `src/copy`.
- Use logical CSS properties (`ms-*`, `ps-*`, `start-*`) so RTL can be added later.
- Dates are ISO strings in storage; format at the edge.
- Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`). Small, focused commits.

## 7. Design-system rules (critical — this product lives or dies on polish)

- **Never hard-code colors, radii, shadows, durations or easings in components.** Use tokens from `src/styles/tokens.css` and `src/lib/motion/tokens.ts` (see SPEC §10–§11).
- **Animate `transform` and `opacity` only** for anything that runs continuously or on many elements. No animating `width/height/top/left`, no per-frame React state for camera motion (use `motion` values / refs).
- **Avoid SVG `filter` blur on many elements.** Fake glow with radial-gradient circles and layered strokes. At most one or two filtered elements on screen at once (e.g. the selected node).
- **Respect `prefers-reduced-motion`.** Every animation has a reduced variant (crossfade or instant). Starfield becomes static. Test it.
- **60 fps budget.** If a change makes pan/zoom drop below 60 fps on a 300-node constellation, fix it before moving on.
- **Every interactive element** has hover, focus-visible, active, disabled states. Focus rings are visible and on-brand.
- **Touch targets ≥ 44×44 px** (nodes have an invisible larger hit circle).
- **No layout shift** when panels open — panels overlay the canvas; the camera nudges instead.
- Visual changes should be verified in a real browser (Playwright screenshot or manual run), not assumed.

## 8. Content & legal rules

- This is *inspired by* classic RPG skill constellations. **Do not use any third-party game assets, names, logos, fonts, sounds, or trademarked terms** in the UI, copy, repo or marketing. All art, glyphs, sounds, and text must be original or permissively licensed (record the license in `public/ATTRIBUTION.md`).
- Built-in templates must contain **real, working reference links**. Use only reputable sources (official docs, university courses, well-known books/papers, established authors). Never invent URLs. Run `pnpm check:links` and fix or remove any failing link.
- Links are opened with `target="_blank" rel="noopener noreferrer nofollow"`. Only `http:` and `https:` schemes are allowed anywhere a URL is accepted.
- User-supplied Markdown is always sanitized. Never use `dangerouslySetInnerHTML`.

## 9. Workflow

1. Read `SPEC.md` end to end. Note the milestone list (§21).
2. Create `PROGRESS.md` with a checklist copied from the milestones. Keep it current: tick items, note decisions, list known issues. Update it in the same commit as the work.
3. Work **one milestone at a time**, in order. Do not start the next milestone with failing checks.
4. For each task: write or update tests for pure logic first when practical, implement, run the quality gates, then commit.
5. If the spec is ambiguous or contradicts itself, choose the simplest option that preserves the UX intent, record the decision in `PROGRESS.md` under "Decisions", and continue. Only stop to ask when a choice would be expensive to reverse (data model, routing, storage keys).
6. If you must deviate from the spec, say so in `PROGRESS.md` and explain why.
7. Do not add dependencies casually. Each new dependency needs a one-line justification in `PROGRESS.md`. Prefer the platform and existing deps.

## 10. Definition of Done (per feature)

- Matches the SPEC behavior and the described UI states (default, hover, focus, active, disabled, loading, empty, error).
- Keyboard accessible; screen-reader labels present; contrast ≥ 4.5:1 for text.
- Reduced-motion variant implemented.
- Responsive at 360, 768, 1280, 1920 widths.
- Unit tests for any new pure logic; e2e test for any new user flow listed in SPEC §22.
- `typecheck`, `lint`, `test`, `build` green. No new console errors or warnings.
- `PROGRESS.md` updated.

## 11. Things you must not do

- Do not store progress inside structure objects or derive-then-persist state.
- Do not fetch from third-party services at runtime (no favicon APIs, no analytics, no remote fonts at runtime — use `next/font` self-hosting). The app must work fully offline after first load.
- Do not use `localStorage` for documents (small UI prefs only). Documents go to IndexedDB.
- Do not use heavy graph/chart libraries to render the skill tree.
- Do not leave `console.log`, `TODO` without an issue note in `PROGRESS.md`, or commented-out code.
- Do not copy copyrighted text from courses, books or articles into templates. Link to them; describe them in your own words.
- Do not weaken TypeScript strictness or disable lint rules to get green. Fix the cause.

## 12. When you finish a milestone

Run all quality gates, update `PROGRESS.md`, and summarize in a few lines: what was built, what was decided, what is next. Keep the summary factual.
