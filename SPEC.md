# SPEC.md — Constellate

> A web dashboard and editor for skill trees and learning roadmaps, rendered as constellations on a night sky.

Status: v1 specification · Audience: implementing agent + maintainers · Companion file: `AGENT.md`

---

## 1. Vision

Learning paths are usually flat lists or boring boxes-and-arrows charts. Constellate turns a roadmap into a **sky you want to explore**: every skill is a star, every prerequisite is a line of light, every skill group is a constellation. As you learn, lines ignite, stars brighten, and the sky fills with light. The same app lets anyone **author** a complete roadmap — nodes, prerequisites, sub-parts, and curated reference links — and share it.

Design pillars:

1. **Atmosphere first.** The first impression must feel like opening a beautiful game menu: depth, glow, calm motion.
2. **Clarity always.** Beneath the beauty is a precise tool: obvious states, readable labels, no ambiguity about what to learn next.
3. **Fluid.** No hard cuts. Every navigation is a camera move; every state change is a transition.
4. **Authoring is first-class.** Creating a 100-node roadmap must be fast and pleasant, not an afterthought.
5. **Local-first.** Works offline, no account, your data stays yours; export and share are one click.

## 2. Goals and non-goals

**Goals (v1)**
- Explore and track progress on roadmaps rendered as constellations.
- Create, edit, duplicate, delete roadmaps, constellations, nodes, edges, parts and resources.
- Reference links on every node and on every part of a node.
- Built-in templates, starting with a complete **Machine Learning Roadmap** (Appendix A).
- Import/export (JSON bundle), outline import (Markdown list → tree), share by link, export a constellation as PNG/SVG poster.
- Undo/redo, command palette, full keyboard support, responsive, accessible, offline-capable.

**Non-goals (v1)**
- Accounts, cloud sync, real-time collaboration (architecture must not preclude them; see §18).
- AI-generated roadmaps (leave a clean extension point only).
- Social features, comments, public gallery hosting.
- Native mobile apps.

## 3. Personas

- **The Self-Learner** — follows a roadmap (e.g. ML) over months; wants to see progress and know what to do next.
- **The Curator** — builds roadmaps for others (teacher, mentor, community); wants fast authoring, rich references, and shareability.
- **The Explorer** — opens a shared link, wants a beautiful read-only view and a "Copy to my library" button.

## 4. Technology

See `AGENT.md §2` for the pinned stack. Key points: Next.js App Router, TypeScript strict, Tailwind v4 tokens, `motion`, Zustand + Immer, Dexie, Zod, custom SVG graph renderer, Canvas 2D sky.

## 5. Architecture overview

```
┌───────────────────────────── RootLayout (server) ─────────────────────────────┐
│  <SkyShell> (client, persistent)                                                │
│   ├─ <Starfield/>  <Aurora/>  <Vignette/>  <NoiseOverlay/>      (z: 0–1)        │
│   ├─ <CameraProvider>  (motion values: x, y, k; flyTo())                         │
│   │    └─ <GraphCanvas/> or <GalaxyCanvas/>  (SVG layers)       (z: 2)           │
│   ├─ <HUD/>  TopBar · Plaque · ZoomControls · Legend · Minimap    (z: 3)         │
│   ├─ <PanelHost/>  NodePanel · Inspector (right drawer / bottom sheet) (z: 4)   │
│   ├─ <Toasts/> <CommandPalette/> <Dialogs/>                       (z: 5)         │
│   └─ {children}  (route content: library, templates, settings)                   │
└─────────────────────────────────────────────────────────────────────────────────┘
        Stores: documentStore (structure) · progressStore · uiStore · cameraStore
        Repository (Dexie) ⇄ Zod ⇄ stores        Pure logic: src/lib/graph
```

Data flow: user action → store action (Immer) → derived selectors (unlock/progress) → render. Persistence is a debounced (300 ms) write-behind subscriber; undo/redo covers `documentStore` only (progress changes have their own short-lived "Undo" toast).

## 6. Domain model

All types are inferred from Zod schemas in `src/lib/schema`. Every persisted record carries `schemaVersion`.

```ts
export type ID = string; // nanoid(12)
export type ISODate = string;

export type ThemeId = "frost" | "ember" | "verdant" | "void";
export type LockMode = "strict" | "soft" | "free";
export type NodeKind = "skill" | "milestone" | "project";
export type NodeTier = 1 | 2 | 3 | 4; // visual weight; 4 = keystone
export type ResourceType =
  | "article" | "video" | "course" | "book" | "paper"
  | "docs" | "repo" | "tool" | "exercise" | "other";

export interface Roadmap {
  id: ID;
  schemaVersion: 1;
  title: string;                 // 1–80 chars
  subtitle?: string;             // ≤ 120
  description?: string;          // markdown, ≤ 4000
  theme: ThemeId;
  tags: string[];
  settings: { lockMode: LockMode; showLabels: "auto" | "always" | "hover" };
  origin?: { templateId: string; templateVersion: number };
  constellationOrder: ID[];      // order in the rail
  galaxyLayout: Record<ID, { x: number; y: number }>; // constellation positions on the galaxy map
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Constellation {
  id: ID;
  roadmapId: ID;
  title: string;                 // "Deep Learning"
  blurb?: string;                // ≤ 200, one-line "what this is"
  glyph?: string;                // icon key from the built-in glyph set
  accent?: string;               // optional token key overriding roadmap theme accent
  outline: Array<[number, number]>; // optional ghost silhouette polyline in world coords
  bounds: { w: number; h: number }; // world size, default 2000×1200
}

export interface SkillNode {
  id: ID;
  constellationId: ID;
  title: string;                 // ≤ 60
  summary?: string;              // ≤ 200 (shown in tooltip)
  body?: string;                 // markdown "why it matters / what to learn"
  kind: NodeKind;
  tier: NodeTier;
  maxRank: number;               // 1–5; 1 = simple on/off skill
  weight: number;                // relative effort for progress math, default 1
  estimateHours?: number;
  x: number; y: number;          // world coords within constellation bounds
  parts: Part[];                 // sub-parts / sub-topics
  resources: Resource[];         // node-level references
  tags: string[];
}

export interface Part {
  id: ID;
  title: string;                 // "Matrix multiplication"
  note?: string;
  resources: Resource[];         // part-level references
}

export interface Resource {
  id: ID;
  title: string;
  url: string;                   // http(s) only
  type: ResourceType;
  author?: string;
  free?: boolean;
  minutes?: number;              // estimated time
  primary?: boolean;             // "start here"
  note?: string;                 // ≤ 200
}

export interface Edge {
  id: ID;
  roadmapId: ID;
  from: ID; to: ID;              // node ids (may cross constellations)
  kind: "requires" | "recommends";
  minState: "in_progress" | "mastered"; // default "mastered"; only for "requires"
}

// --- Progress (separate table, keyed by nodeId) ---
export type NodeStatus = "not_started" | "in_progress" | "mastered";
export interface NodeProgress {
  nodeId: ID;
  roadmapId: ID;
  status: NodeStatus;
  rank: number;                  // 0..maxRank
  partsDone: ID[];
  note?: string;                 // personal markdown notes
  startedAt?: ISODate;
  masteredAt?: ISODate;
  updatedAt: ISODate;
}

// --- Derived (never persisted) ---
export type EffectiveState = "locked" | "available" | "in_progress" | "mastered";
```

Rules:
- `requires` edges gate unlocking. `recommends` edges are visual hints (dashed) and never lock.
- A node has an implicit `unlockRule` of **all** `requires` predecessors satisfied. (A per-node `any` rule is a v1.1 option; keep the selector signature ready for it.)
- Edges whose endpoints are in different constellations are **portal edges** (see §9.5).
- **Cycles are forbidden** among `requires` edges. The editor must reject an edge that would create one (§13.3).
- IDs are stable; deleting a node deletes incident edges and its progress.

### 6.1 Storage (Dexie)

Tables: `roadmaps`, `constellations`, `nodes`, `edges`, `progress`, `meta`.
Indexes: `constellations.roadmapId`, `nodes.constellationId`, `edges.roadmapId`, `edges.from`, `edges.to`, `progress.[roadmapId+nodeId]`.
`Repository` interface (async) wraps all access so a remote implementation can be swapped in later:

```ts
interface Repository {
  listRoadmaps(): Promise<Roadmap[]>;
  loadRoadmap(id: ID): Promise<RoadmapBundle | null>;     // structure + progress
  saveStructure(bundle: StructureBundle): Promise<void>;  // transactional
  saveProgress(items: NodeProgress[]): Promise<void>;
  deleteRoadmap(id: ID): Promise<void>;
}
```

### 6.2 Migrations
`schemaVersion` on every record + a `migrate(record)` chain per type. Loading data newer than the app supports shows a blocking "Update required" dialog and never overwrites.

## 7. Information architecture and routes

| Route | Purpose | Rendering |
|---|---|---|
| `/` | **Observatory** — library of the user's roadmaps + "Create" + "Templates" strip | client page in shell |
| `/templates` | Template gallery | SSG |
| `/templates/[slug]` | Template preview (read-only constellation view) + "Add to my library" | SSG via `generateStaticParams` |
| `/r/[roadmapId]` | **Galaxy** — all constellations of a roadmap | client |
| `/r/[roadmapId]/[constellationId]` | **Constellation view** (explore or edit) | client |
| `/r/[roadmapId]/[constellationId]?node=<id>` | Same, with node panel open (deep-linkable) | client |
| `/view#d=<compressed>` | Read-only shared roadmap viewer (data in hash, never sent to server) | client |
| `/import` | Import JSON / outline | client |
| `/settings` | Preferences, data management | client |
| `not-found`, `error` | Themed fallbacks (a "lost star" illustration, button to return home) | — |

Edit mode is a UI mode (`uiStore.mode: "explore" | "edit"`) persisted per roadmap; URL param `?mode=edit` can force it. Route changes always drive a camera move (§11.3).

## 8. Screens — detailed UI/UX

General layout rules: the **canvas is full-bleed**; chrome is translucent "frosted glass" floating above it with 16 px outer margins on desktop. Chrome never fully obscures the sky; it recedes (opacity 0.0→1.0 on hover/activity) during long idle periods only if the user enables "Immersive chrome" in Settings (default off).

### 8.1 Observatory (`/`)

Purpose: pick or create a roadmap. Feels like entering an observatory at night.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ✦ CONSTELLATE                                        [⌘K Search]  [⚙]        │
│                                                                              │
│            Your Skies                                                        │
│   ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌ ─ ─ ─ ─ ─ ─ ┐      │
│   │  ·  ✦─·       │ │   ✦ ·─✦       │ │  mini         │ │    +        │      │
│   │ ·─✦   ·─✦     │ │  ·    ✦─·     │ │ constellations│ │ New roadmap │      │
│   │ ML Roadmap    │ │ Embedded Sys  │ │               │ └ ─ ─ ─ ─ ─ ─ ┘      │
│   │ 8 const · 62  │ │ 5 const · 31  │ │               │                      │
│   │ ▓▓▓▓▓░░░ 34%  │ │ ▓▓░░░░░░ 12%  │ │               │                      │
│   └───────────────┘ └───────────────┘ └───────────────┘                      │
│                                                                              │
│   Start from a template                                         See all →   │
│   [ Machine Learning ] [ Web Dev ] [ Embedded & Robotics ] [ Blank ]         │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Background: full sky with slow starfield parallax; subtle mouse-parallax (±8 px on far layer, ±20 px on near layer).
- **RoadmapCard** (280×200 min): glass surface, 1 px inner border at 12 % white, 20 px radius. Top: `MiniConstellation` (SVG preview rendered from real node positions, all constellations tiled, stars colored by state). Bottom: title (Display font, small caps), meta line, thin progress bar with glow tip. Hover: card lifts 4 px, border brightens, mini-stars twinkle (staggered), cursor-tracked radial highlight. Click → camera "zoom into card" transition to Galaxy (§11.3).
- Card menu (⋯): Rename, Duplicate, Export JSON, Share link, Delete (confirm dialog).
- **Empty state:** centered illustration (a single dim star with a faint dotted constellation outline), copy "Your sky is empty. Light the first star.", primary buttons "Create roadmap" and "Browse templates".
- **New roadmap dialog:** Title, optional subtitle, theme picker (4 swatches with live preview of accent glow), lock mode (segmented: Strict / Soft / Free, with one-line explanations), "Start blank" or "Start from template" tabs.

### 8.2 Galaxy (`/r/[roadmapId]`)

All constellations of the roadmap on one pannable/zoomable sky. Analogous to the "choose a skill" screen.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ✦ › ML Roadmap                                  [Explore|Edit]  ⌘K  ⚙  ⤓    │
│                                                                              │
│        ·✦─✦·            ✦─·─✦                  ✦·                            │
│       Math Foundations   Programming &Data      Classical ML                 │
│       Lv 38 · Adept       Lv 71 · Expert        Lv 12 · Novice              │
│                                                                              │
│              ✦─·✦                 ·─✦─·                                      │
│             Deep Learning        Computer Vision                             │
│                                                                              │
│  ┌ Plaque ─────────────────────────────────────────────────────────────┐    │
│  │ ML Roadmap · Overall Lv 34 ▓▓▓▓▓░░░░░░░░ · Next: Eigen & SVD       │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Each constellation is a **GalaxyCluster**: a miniature of its real node layout (scaled to ~240 px), stars colored by state, lines drawn faintly, label under it (Display font, letter-spaced), and a level + tier title line.
- **Hover:** cluster scales 1.06, stars brighten, label gains glow, a tooltip shows "5 of 9 mastered · ~14 h left". Other clusters dim to 55 %.
- **Click / Enter:** fly into that constellation (§11.3).
- **Layout:** default positions are auto-computed (golden-angle spiral around the center, ordered by `constellationOrder`); in Edit mode clusters can be dragged (positions saved to `galaxyLayout`).
- Edit mode adds a "+ Constellation" ghost cluster at the end of the order.
- Left **rail** (collapsible, 240 px): list of constellations with level rings; clicking flies to it. Active one highlighted with an accent bar.

### 8.3 Constellation view (`/r/…/[constellationId]`) — the hero screen

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ ✦ › ML Roadmap › Deep Learning           [ Explore | Edit ]   🔍 ⌘K   ⚙   ⤓ ⤴  │ 56px glass bar
├──────┬───────────────────────────────────────────────────────────────┬───────────┤
│ Rail │                                                               │           │
│ ◉ Ma │                         ✦ Small GPT (project)                 │  Node     │
│ ◉ Pr │                         │                                     │  Panel    │
│ ◉ Cl │                    ✦────✦ Transformers                        │  (420px)  │
│ ◉ DL │                    │                                          │  slides   │
│ ○ CV │           ✦───✦    ✦ Seq Models                               │  in on    │
│ ○ NL │           │   │    │                                          │  select   │
│ ○ RL │        Reg   CNN ──┘                                          │           │
│ ○ Ops│             ╲ │                                               │           │
│      │              PyTorch                                          │           │
│ [map]│                │                                              │           │
│      │       Backprop─┴─Neurons & MLPs                               │           │
│      │                                                               │           │
├──────┴───────────────────────────────────────────────────────────────┴───────────┤
│  [−][+][⤢]    Legend ◌ locked ◎ available ◐ in progress ● mastered               │
│        ┌──────────────── Plaque ────────────────┐                               │
│        │  DEEP LEARNING   Lv 41 · Adept         │                               │
│        │  ▓▓▓▓▓▓▓▓░░░░░░░░  4 / 9 mastered      │                               │
│        │  Next up → Regularization & Normalization                              │
│        └────────────────────────────────────────┘                               │
└──────────────────────────────────────────────────────────────────────────────────┘
```

**Canvas layers (bottom → top, all in one SVG with a single camera `<g transform>`):**
1. *Ghost outline* — the constellation's silhouette polyline at 6 % opacity (optional art).
2. *Dust & guide stars* — 40–80 tiny decorative dots local to this constellation (deterministic from constellation id).
3. *Edges* — one `<path>` per edge.
4. *Node halos* — radial-gradient circles (no blur filters).
5. *Node glyphs* — star shapes + rank pips + ring.
6. *Labels* — HTML-in-SVG avoided; use SVG `<text>` with paint-order stroke for legibility.
7. *Interaction overlay* — hit circles (r = max(visual r, 22 px / k)), hover/selection rings, marquee, connection ghost line.
8. *Particles* — Canvas 2D overlay for celebration sparks (above SVG, pointer-events none).

**Node visual design**
- Shapes by `kind`/`tier`: tier 1 = 4-point star (r 7), tier 2 = 4-point star with soft cross-flare (r 9), tier 3 = 8-point star (r 12), tier 4 / keystone = 8-point star inside a thin double ring with 12 tiny tick marks (r 16). `milestone` = hexagon-framed star. `project` = diamond glyph with an inner dot (distinct silhouette so projects are findable at a glance).
- **Rank pips:** `maxRank` small dots in an arc beneath the node; filled pips = rank achieved.
- **State styling:**
  - *locked* — color `--star-locked`, opacity 0.35, no halo, label at 45 % opacity, tiny lock tick on keystone only.
  - *available* — `--star-available`, soft halo, **breathing pulse** (scale 1→1.12, opacity 0.7→1, 2.8 s, staggered by node index), label full.
  - *in_progress* — `--star-progress` (warm), half-filled ring showing part/rank completion, halo steady.
  - *mastered* — `--star-mastered` (bright white-gold core), strong halo, slow rotating flare (60 s/rev), label with subtle glow.
- **Labels:** Display font 11–13 px (scaled by `k` within clamps), uppercase with 0.08em tracking, placed below node by default; auto-flip above if it would collide (simple collision pass at load/layout change). Visibility per `showLabels` setting and semantic zoom (§14).
- **Edges:** 1.25 px stroke. *Unlit* edge (either end locked/not-mastered): `--line-dim` at 35 %. *Lit* edge (predecessor satisfied): gradient from predecessor color to successor color with a soft 3 px underglow stroke at 20 %. `recommends` edges: dashed (3 6), 25 % opacity. Slight curvature (quadratic Bézier offset by 6 % of length) so lines feel hand-drawn rather than CAD.
- **Hover:** node scales 1.15 (spring), ring appears, connected edges brighten and their neighbors' labels show; tooltip card after 150 ms (title, summary, state, rank, est. hours, "n resources").
- **Selected:** persistent double ring with a slow rotating dashed outer ring; camera eases so the node sits at ~35 % from the left (to clear the panel); URL `?node=` updates.

**Interaction (Explore mode)**
- Click node → select + open Node Panel.
- **Hold-to-advance:** press and hold on the node (or the panel's primary button / `Space`) for 550 ms: a conic progress ring fills around the node (and the button) with a rising soft hum if sound is on; release early cancels with a quick reverse. Completion advances state: `not_started → in_progress → (ranks…) → mastered`. For `maxRank > 1`, each hold adds one rank; the last rank sets `mastered`.
- Right-click / long-press (touch) → context menu: Set status ▸, Open resources, Copy link to node, (Edit mode) Delete.
- Locked node click: panel opens in "locked" presentation listing unmet prerequisites as chips (click chip = fly to it). In `strict` mode the hold button is disabled with an explanatory tooltip; in `soft` mode it shows "Start anyway" and logs a gentle toast; in `free` mode nothing is locked.
- Every progress change shows a toast with **Undo** (6 s).

**Plaque (bottom center HUD):** constellation title (Display font 18 px), `Lv N · Tier` (Novice 0–24, Apprentice 25–49, Adept 50–74, Expert 75–99, Master 100), progress bar (4 px, glowing leading tip), mastered counter, and a **Next up** suggestion = the available node with the highest `weight` (ties: closest to already-mastered nodes). Clicking "Next up" flies to the node. On narrow screens the plaque collapses to a single line.

**Minimap (bottom of rail, 160×100):** simplified dots/lines for the current constellation with a draggable viewport rectangle. Hidden on mobile.

**Zoom controls (bottom-left):** `−` `+` `fit`. Mouse wheel zooms at pointer; trackpad pinch supported; double-click empty space = zoom in 1.5× at point (Explore mode only).

### 8.4 Node Panel (right drawer / bottom sheet)

Width 420 px (≥1280), 380 px (≥1024), full-width bottom sheet below 768 px with snap points 32 % / 62 % / 92 %.

```
┌───────────────────────────────────────────┐
│  ◁ prev   ✦  PYTORCH FLUENCY        ✕    │  header, sticky
│  Deep Learning · Tier 2 · ~12 h           │
│  [ Not started | In progress | Mastered ] │  segmented control
│  Rank  ● ● ○   (2 / 3)        [ − ][ + ]  │  only if maxRank > 1
│  ┌──────── Hold to advance ─────────────┐ │
│  │  ◔  Hold  Space                      │ │  primary action w/ conic fill
│  └──────────────────────────────────────┘ │
│  ── Overview ───────────────────────────  │
│  Markdown body…                           │
│  ── Requires ──   (Neurons & MLPs ✓) (NumPy ✓) │  chips; ✓ satisfied, 🔒 not
│  ── Unlocks ───   (Conv Nets) (Seq Models)     │
│  ── Parts  3/5 ─────────────────────────  │
│  ☑ Tensors & autograd              2 ⛓   │  checkbox + resource count; expand
│  ☑ nn.Module & optimizers          1 ⛓   │
│  ☐ Datasets & DataLoaders          1 ⛓   │
│      ↳ ▸ PyTorch Tutorials — docs · free  │  expanded part shows its links
│  ── References ─────────────────────────  │
│  ★ Start here                             │
│  ▸ [docs] PyTorch Tutorials · free · ↗    │
│  ▸ [course] fast.ai Practical DL · ↗      │
│  ── My notes ───────────────────────────  │
│  (markdown editor, autosave)              │
│  [ Edit node ]  (Edit mode: inline fields)│
└───────────────────────────────────────────┘
```

- **Header** shows an animated star glyph reflecting state. Prev/next buttons walk nodes in a stable order (topological, then by x).
- **Segmented status control** animates its pill with a shared-layout spring. Disabled segments (locked in strict mode) show tooltips.
- **Parts:** checkbox list; checking parts updates node `in_progress` automatically (first part checked ⇒ `in_progress` if still `not_started`). When all parts are done, a non-blocking inline prompt appears: "All parts complete — mark mastered?" with a button.
- **Resources:** each row = type icon, title, hostname, `free` badge, `~N min`, external-link icon; `primary` ones listed first under "★ Start here". Rows are real `<a>` elements. Hover shows the user-visible `note` in a popover. A copy-link icon button appears on hover. If the URL is dead (`linkStatus` is a client-side cache only, v1.1) a small warning icon shows.
- **Animations:** panel slides from the right with a spring (stiffness 260, damping 30) while content sections fade/translate up with 40 ms stagger. Closing reverses in 180 ms. Switching between nodes crossfades content (no panel re-slide).
- In **Edit mode** the same panel becomes the **Inspector** (see §8.5).

### 8.5 Editor mode

Toggle via the top-bar segmented control or `E`. Transition (§11.4): a thin accent-colored frame fades in around the canvas, a **tool dock** rises from the bottom, grid dots fade in at 8 % opacity, node halos soften, and a "Editing" chip appears in the top bar.

**Tool dock (bottom center, glass pill):** `Select (V)` · `Add star (N)` · `Connect (C)` · `Pan (H / hold Space)` · divider · `Undo ⌘Z` · `Redo ⇧⌘Z` · divider · `Auto-layout` · `Import outline` · `Snap` toggle · `Grid` toggle.

**Core editing behaviors**
- **Add star:** `N` or double-click empty canvas → star spawns with a scale-in + ring ripple at the pointer, title field focused inline (floating input at the node, Enter commits, Esc cancels and removes).
- **Move:** drag; grid snap 20 world units (hold Alt to bypass); live alignment guides (thin accent lines) to nearby node centers.
- **Connect:** drag from the node's **connection handle** (small circle appearing on hover at the node's edge) to another node, or use Connect tool and click source then target. A ghost line follows the pointer; valid targets glow, invalid ones (would create a cycle, duplicate, self) shake 2 px and show a tooltip reason. Release on empty canvas opens a quick "Create new star here?" menu.
- **Select:** click, shift-click, marquee drag. Multi-select shows group bounding box with move handles. `Delete` removes (undoable; confirm only when deleting > 5 nodes).
- **Edge editing:** click an edge to select (thicker hit area), inspector offers kind (requires/recommends), min state, delete. Dragging an edge's midpoint handle adds curvature offset (stored as `bend` in v1.1; v1 may omit).
- **Auto-layout:** layered (top→bottom or bottom→top as in the hero mock: roots at bottom, deeper skills upward) computed by `dagre`-style layering in `lib/graph/layout.ts`, then **perturbed** by seeded noise (±14 px) and relaxed so it looks constellation-like, not grid-like. Animated: nodes spring to new positions (stagger 8 ms). Undoable. Never run implicitly.
- **Inspector (right panel in Edit mode):** fields — Title, Summary, Kind (segmented), Tier (1–4 stepper with live glyph preview), Max rank, Weight, Estimated hours, Tags, Body (markdown editor with preview tab), **Parts** (sortable list; add/rename/delete; each part has its own resources list), **Resources** (sortable list; "Add link" row with URL paste → auto-detects `type` from hostname/path heuristics (youtube→video, arxiv→paper, github→repo, docs.* →docs, etc.), title can be fetched **only if the user pastes it manually** — no network lookups).
- **Resource editor row:** type select (icon dropdown), title, URL (validated live, red hint if not http/https), author, minutes, free toggle, primary star, note. Drag handle to reorder (keyboard: Alt+↑/↓).
- **Constellation settings dialog:** title, blurb, glyph, accent override, world size, edit ghost outline (draw polyline mode), delete.
- **Roadmap settings dialog:** title/subtitle/description, theme, lock mode, label mode, danger zone.
- **Outline importer** (dialog): paste a nested Markdown list, e.g.
  ```
  - Linear Algebra
    - Vectors & Matrices [link: https://…]
    - Eigen & SVD
  ```
  Parser rules: top-level bullets = constellations (or one constellation if "Single constellation" is chosen); nested bullets = nodes; indentation = `requires` edge from parent; `[link: url]`/Markdown links become resources; `{tier:3}`, `{rank:3}`, `{hours:8}` inline attributes. Preview pane shows the resulting mini tree before commit.
- Autosave indicator in the top bar ("Saved · just now" with a tiny check animation).

### 8.6 Command palette (`⌘K` / `Ctrl+K`)

`cmdk` dialog, 640 px wide, glass, backdrop blur 12 px, opens with scale 0.97→1 + fade (160 ms). Groups: **Go to** (roadmaps, constellations, nodes — fuzzy matched with title + tags), **Actions** (New node, New constellation, Toggle edit mode, Fit view, Export, Share, Import outline, Switch theme), **Help** (Keyboard shortcuts). Results show breadcrumb and state icon. Arrow keys navigate; Enter runs; `>` prefix filters to actions; `#` filters tags.

### 8.7 Share, import, export

- **Export JSON bundle** (`.constellate.json`): structure + progress optional (checkbox "Include my progress"). File name `roadmap-title.constellate.json`.
- **Share link:** structure only (no progress/notes) compressed with `lz-string` into `/view#d=…`. If payload > 100 KB compressed, show a message recommending file export. Dialog shows link + copy button + QR (optional v1.1).
- **Shared viewer:** identical Constellation/Galaxy UI in read-only Explore mode; banner "You're viewing a shared roadmap" with **Copy to my library** button (assigns fresh IDs).
- **Poster export:** from a constellation view, "Export image" → PNG (2×) or SVG of the current constellation with title/plaque, on the sky background, rendered offscreen. Includes subtle attribution line.
- **Import:** drop zone for `.constellate.json`; Zod validation with human-readable error list; conflict choice ("Import as new" default / "Replace existing" when IDs collide).

### 8.8 Settings

Sections: **Appearance** (default theme, reduced motion override: System/On/Off, starfield density Low/Med/High, immersive chrome), **Behavior** (default lock mode for new roadmaps, hold duration 400–900 ms, confirm destructive actions), **Sound** (off by default; volume), **Data** (export all, import, wipe all with typed confirmation), **About** (version, attribution, keyboard shortcuts).

### 8.9 Empty / loading / error states

- Loading roadmap: stars fade in with a left-to-right stagger over 400 ms (no spinners). If IndexedDB takes > 600 ms show a faint pulsing star at center.
- Roadmap not found: themed 404 ("This star isn't on the map.") with "Back to Observatory".
- Storage unavailable (private mode): banner explaining data is in-memory only + prominent export button.
- Constellation with no nodes (Edit): ghost hint "Double-click anywhere to place your first star." with a gently pulsing ring.

## 9. Visual design system

### 9.1 Atmosphere
- **Sky gradient:** `radial-gradient(120% 90% at 50% 110%, #0f1c33 0%, #080d1a 45%, #04060d 100%)`.
- **Aurora:** two blurred, slow-drifting gradient blobs (accent at 10–14 % opacity, `mix-blend-mode: screen`), drifting on 60–90 s loops via CSS transform only. Sits behind the starfield.
- **Starfield (Canvas 2D, full-screen, DPR capped at 2):** 3 parallax layers (far 160 stars / mid 70 / near 24 at "Medium"), sizes 0.4–1.6 px, twinkle via per-star sine phase, pointer parallax, camera parallax (far layer moves at 3 % of camera delta, mid 7 %, near 14 %) so flying between constellations feels deep. Occasional shooting star (every 25–60 s, 600 ms, disabled under reduced motion). Pause when tab hidden. Static single frame under reduced motion.
- **Vignette:** edges darken to 0.55 black; **noise overlay:** 3 % opacity tiled PNG to kill gradient banding.

### 9.2 Color tokens (default theme **Frost**)

```css
:root {
  --sky-0: #04060d;   --sky-1: #080d1a;   --sky-2: #0f1c33;
  --surface-glass: rgb(14 22 40 / 0.62);        /* + backdrop-filter: blur(14px) saturate(140%) */
  --surface-glass-strong: rgb(10 16 30 / 0.82);
  --border-glass: rgb(200 225 255 / 0.12);
  --text-1: #eaf4ff;  --text-2: #a9bdd6;  --text-3: #6f85a3;   /* ≥4.5:1 on glass */
  --accent: #7fd4ff;  --accent-soft: rgb(127 212 255 / 0.18);
  --star-locked: #5b6b85;
  --star-available: #bfe9ff;
  --star-progress: #ffd08a;
  --star-mastered: #fff6dc;
  --line-dim: #3a4a66;
  --line-lit: #9fdcff;
  --danger: #ff7a8a;  --success: #7cf0c0;  --warning: #ffcf6e;
  --radius-sm: 8px; --radius-md: 14px; --radius-lg: 20px;
  --shadow-float: 0 12px 40px rgb(0 0 0 / .45), inset 0 1px 0 rgb(255 255 255 / .06);
  --focus-ring: 0 0 0 2px var(--sky-1), 0 0 0 4px var(--accent);
}
[data-theme="ember"]   { --accent: #ff9f6b; --line-lit: #ffc29a; --star-available: #ffd9bf; --sky-2: #2a1410; }
[data-theme="verdant"] { --accent: #7df0b4; --line-lit: #a8f5cd; --star-available: #c9fbe0; --sky-2: #0c2620; }
[data-theme="void"]    { --accent: #c3a6ff; --line-lit: #d9c8ff; --star-available: #e6dcff; --sky-2: #1a1233; }
```

### 9.3 Typography
- **Display:** Cinzel (variable, via `next/font`) — titles, constellation names, plaque, node labels (uppercase, tracking 0.06–0.1em).
- **UI/body:** Inter (variable) 14/22 body, 12/18 captions; numerals tabular in stats.
- **Mono:** JetBrains Mono for shortcuts, URLs, code.
- Scale: 11 · 12 · 14 · 16 · 20 · 28 · 40. Display sizes use `clamp()` for fluid scaling.
- Future: Vazirmatn as the Persian UI fallback (RTL support is v1.1 but logical properties are required now).

### 9.4 Iconography
Lucide icons (1.5 px stroke) for UI chrome. Star/glyph shapes for nodes are custom SVG paths in `components/graph/glyphs.tsx` (original designs). Constellation `glyph` set (~24 symbols: brain, chip, atom, book, code, gear, leaf, eye, chat, rocket, …) as simple line icons.

### 9.5 Portal beacons (cross-constellation prerequisites)
When a node requires a node in another constellation, draw a short **beacon line** from the node toward the canvas edge in the direction of the source cluster, terminating in a small hollow diamond labeled with the source constellation's glyph. Hover shows the source node's title; click flies to it (camera route: zoom out → pan → zoom in). Beacon turns solid once satisfied. The Node Panel's "Requires" chips are the accessible equivalent.

### 9.6 Surfaces and elevation
Three levels: *canvas* (no chrome) → *glass* (bars, panels, dock) → *glass-strong* (dialogs, palette). All glass has 1 px `--border-glass`, a top inner highlight, and `--shadow-float`. Never use pure black or pure white fills.

### 9.7 Sound (optional, default off)
Tiny original synthesized cues via WebAudio (no asset downloads): select (soft tick), hold-charge (rising sine), unlock (two-note chime), level-up (three-note arpeggio), error (muted thud). Volume ≤ 30 %. Muted when `prefers-reduced-motion` is set unless explicitly enabled.

## 10. Motion specification

### 10.1 Tokens (`src/lib/motion/tokens.ts`)

```ts
export const duration = { instant: 0.08, fast: 0.16, base: 0.24, slow: 0.42, cinematic: 0.9, epic: 1.4 };
export const ease = {
  standard: [0.2, 0.8, 0.2, 1],       // general UI
  emphasized: [0.16, 1, 0.3, 1],      // entrances
  exit: [0.4, 0, 1, 1],               // exits
  inOutSoft: [0.65, 0, 0.35, 1],      // camera tweens
} as const;
export const spring = {
  ui:     { type: "spring", stiffness: 380, damping: 32, mass: 0.9 },
  panel:  { type: "spring", stiffness: 260, damping: 30 },
  node:   { type: "spring", stiffness: 520, damping: 24 },
  camera: { type: "spring", stiffness: 90,  damping: 20, mass: 1.2 },
  gentle: { type: "spring", stiffness: 140, damping: 22 },
} as const;
export const stagger = { list: 0.04, nodes: 0.012, edges: 0.02 };
```

A single hook `useMotionPrefs()` returns `{ reduced }`; every animated component takes its variants from helpers that swap to instant/crossfade variants when `reduced`.

### 10.2 Micro-interactions
| Element | Behavior |
|---|---|
| Buttons | hover: brighten + 1 px lift; press: scale 0.97 (`spring.ui`); focus-visible ring |
| Cards | hover lift 4 px + glow border; press 0.99 |
| Segmented control | active pill moves via shared `layoutId` spring |
| Toggles | thumb spring; track color cross-fades 160 ms |
| Tooltips | 120 ms delay, fade+4 px translate, 140 ms |
| Dialogs | backdrop fade 180 ms; panel scale 0.96→1 + fade, `ease.emphasized` 220 ms |
| Toasts | slide up 12 px + fade; stack with layout animation; auto-dismiss with thin countdown bar |
| Lists (resources/parts) | enter: fade+8 px up with `stagger.list`; reorder via `layout` animations |

### 10.3 Navigation / camera choreography
The camera holds `{x, y, k}` as motion values. `flyTo(target, opts)` animates with `spring.camera` (or `ease.inOutSoft` over `duration.cinematic` when a fixed length is needed).

**Observatory → Galaxy (roadmap open):** the clicked card's mini-constellation scales up (shared-element feel) while the rest of the page fades out (200 ms); the sky camera dollies forward (k 0.85→1, 700 ms); galaxy clusters fade/scale in with 60 ms stagger.

**Galaxy → Constellation (zoom in):** (1) non-target clusters fade to 0 over 280 ms; (2) camera zooms on target cluster to fill the viewport (700 ms, `inOutSoft`); (3) cross-dissolve from the cluster miniature to the full node graph (the node positions are identical, so stars appear to "grow" in place); (4) labels and plaque fade in 160 ms after; (5) edges draw in (see below). Total ≈ 1.0 s. Starfield parallax shifts during the move for depth.

**Constellation → Constellation (rail click / `[` `]`):** zoom *out* to Galaxy scale (350 ms) → pan to the new cluster (450 ms) → zoom *in* (450 ms) with the above reveal. If the clusters are adjacent on the galaxy map, skip the full zoom-out and do a 650 ms arc (zoom to k·0.7 mid-flight). Interruptible: new `flyTo` cancels the previous with velocity preserved.

**Edge draw-in:** animate `pathLength` 0→1 using `stroke-dasharray: 1` and `stroke-dashoffset`, 420 ms each, staggered by graph depth (BFS from roots, 70 ms per level) so the tree "grows" upward.

**Node reveal:** scale 0.4→1 + opacity 0→1 with `spring.node`, staggered by depth then x.

**Back to Galaxy (`Esc` with no selection / breadcrumb):** reverse of zoom-in.

### 10.4 State-change effects
- **Select node:** ring draws in (stroke-dash, 240 ms), camera eases to offset position (`spring.gentle`).
- **Hold-charge:** conic ring fills linearly across the hold duration; at 100 % a bright flash (opacity 0→0.9→0, 220 ms).
- **Node becomes in_progress:** color tween to `--star-progress` over 300 ms; halo grows 1.0→1.25 and settles.
- **Node becomes mastered ("ignite"):** (1) core flashes white (120 ms); (2) a shockwave ring expands from r=node to r=node×4 while fading (600 ms); (3) 10–14 spark particles (Canvas) burst radially with friction, gold→white, 700 ms; (4) outgoing lit edges animate their gradient sweeping source→target (400 ms each, 80 ms stagger); (5) each successor that just became *available* transitions from locked styling with a "wake-up" (scale 0.9→1.05→1, brightness ramp, 450 ms); (6) the plaque progress bar eases to its new value (500 ms) and the number ticks up.
- **Rank pip fill:** pip scales 0→1.3→1 with a tiny sparkle.
- **Level up (tier title changes):** plaque glows pulse once; centered toast banner "Adept reached" (Display font) rises and fades over 1.8 s.
- **Constellation complete (100 %):** all edges flash in a traveling wave from roots to leaves (900 ms), the ghost outline brightens to 30 % for 1.2 s and then settles at 14 %; banner "Constellation complete" ; confetti-free — only light.
- **Un-doing progress:** reverse micro-animations at 60 % speed; no celebration.
- **Edit-mode toggle:** 320 ms: frame fade-in, dock rises with `spring.panel`, halos soften, grid dots fade in.
- **Delete node:** star collapses to a point with a faint implosion ring (180 ms); incident edges retract toward the surviving endpoint.

## 11. Interactions, gestures, shortcuts

**Pointer:** drag = pan (empty space), wheel = zoom to cursor, pinch = zoom, double-click = zoom-in (Explore) / add star (Edit). Inertia on pan release (friction 0.92/frame equivalent via spring).

**Camera limits:** `k ∈ [0.25, 3]`; pan clamped so ≥ 20 % of the constellation bounds remain visible.

**Keyboard (global)**

| Key | Action |
|---|---|
| `⌘/Ctrl+K` | command palette |
| `?` | shortcuts sheet |
| `E` | toggle Explore/Edit |
| `Esc` | close dialog → deselect → back to Galaxy |
| `[` / `]` | previous / next constellation |
| `0` | fit view · `+`/`−` zoom |
| `G` | go to Galaxy · `O` go to Observatory |
| `/` | focus search in palette |

**Graph navigation (accessible):** the canvas has `role="application"` with a roving tabindex on node hit-targets. `Tab` enters the graph at the **Next up** node (else first root); arrow keys move focus to the nearest node in that direction (spatial navigation algorithm in `lib/graph/spatial-nav.ts`); `Enter` opens the panel; `Space` (hold) advances; `Shift+Enter` in Edit mode renames inline. A hidden live region announces state changes ("Backpropagation mastered. 2 new skills available.").

**Edit mode extras:** `N` add, `C` connect, `V` select, `Del/Backspace` delete, `⌘D` duplicate selection, `⌘A` select all, arrow keys nudge (Shift ×10), `⌘Z` / `⇧⌘Z` undo/redo, `⌘S` force-save (shows "Saved").

## 12. Graph logic (`src/lib/graph`) — pure and tested

1. **`effectiveState(node, ctx)`**: if progress `mastered` → `mastered`; else if `in_progress` → `in_progress`; else if lockMode is `free` or all `requires` predecessors satisfy `minState` → `available`; else `locked`. (A node already started stays `in_progress` even if prerequisites were later un-mastered; it shows a small "prereq changed" hint.)
2. **`unmetPrereqs(nodeId)`** returns the list of unsatisfied predecessors for panel chips.
3. **Cycle detection:** `wouldCreateCycle(edges, from, to)` via DFS on `requires` edges. Also run on import; imports with cycles are rejected with the offending path in the error.
4. **Progress math:** `nodeCompletion` = mastered → 1; in_progress → `max(rank/maxRank, partsDone/parts.length)` capped at 0.9; else 0. `constellationPercent = Σ(weight·completion)/Σweight`. `level = floor(percent·100)` (100 only when everything is mastered). Roadmap level = weighted average over constellations by Σweight.
5. **Next up:** among `available` nodes, score = `weight·10 + (number of successors)·2 − distanceFromRoots`; return top; stable tie-break by title.
6. **Topological order** (for panel prev/next and layout layering).
7. **Auto-layout:** layer by longest path from roots; position layer on y (roots bottom), distribute along x using barycenter ordering to reduce crossings (a few sweeps), then add seeded jitter and a light spring relaxation to keep ≥ 90 world units between nodes.
8. **Outline parser:** `parseOutline(text): { constellations, nodes, edges, errors[] }` with line-numbered errors.
9. **Spatial navigation:** choose the neighbor minimizing `distance + 0.5·angularOffset` within a ±60° cone.

Everything above ships with Vitest suites including property-style tests (random DAGs never report false cycles; unlock is monotonic under mastering).

## 13. Persistence, sync-readiness, and safety

- Write-behind debounced saves; `beforeunload` flush; `navigator.storage.persist()` requested after first roadmap creation.
- Multi-tab: `BroadcastChannel("constellate")` notifies other tabs of changes; they reload affected roadmap state; last-write-wins at the record level (`updatedAt`).
- Data safety: before any destructive import/replace, auto-snapshot the previous roadmap into a `meta` "trash" slot (kept 30 days, restorable from Settings → Data).
- Sync-ready: every record has `id`, `updatedAt`; deletions create tombstones in `meta` — a future remote `Repository` can reconcile.
- **Security:** Zod validate everything; URL allowlist (`http`/`https`); sanitize markdown; strip control characters from titles; cap sizes (title 80, body 20 k chars, nodes per constellation 500, resources per node 50, import file 5 MB); `Content-Security-Policy` header via `next.config` (no inline scripts except Next's nonce, `img-src 'self' data: blob:`, `connect-src 'self'`).

## 14. Rendering and performance

- **Targets:** 60 fps pan/zoom with 300 nodes / 400 edges on a 2020-era laptop; LCP < 2.0 s on desktop broadband; initial JS (shell + Observatory) < 220 KB gz; editor chunk lazy.
- **Camera** uses `motion` values applied directly to the root `<g>` via `transform` — **no React re-render per frame**.
- **Semantic zoom:** `k < 0.5` hide labels and rank pips, simplify edges to straight lines; `0.5–1.2` labels for tier ≥ 2 only unless `showLabels = always`; `> 1.2` show all labels, part counts, tooltips on hover without delay.
- **Culling:** nodes/edges outside the viewport (+ margin) are skipped when count > 150.
- **Memoization:** `NodeGlyph` and `EdgePath` are `React.memo` with narrow selector props; store selectors use shallow equality.
- Starfield: one RAF loop, `OffscreenCanvas` where available; `devicePixelRatio` capped at 2; throttles to 30 fps when no pointer or camera movement for 10 s.
- Images: none required; textures ≤ 40 KB.

## 15. Accessibility

- WCAG 2.2 AA. All text ≥ 4.5:1 on its background (verify on glass over bright stars with the 62 % opaque surfaces).
- Full keyboard operation (§11), visible focus, logical tab order: top bar → rail → canvas → panel → dock.
- Screen-reader: nodes expose `aria-label="{title}, {state}, rank {r} of {max}, {n} prerequisites unmet"`; panel is `role="complementary"` with labelled headings; toasts use `aria-live="polite"`; dialogs trap focus and restore it.
- Color is never the only state indicator: shapes/rings/pips/labels differ per state; a **High-contrast** toggle thickens lines and adds state icons (lock / dot / half-ring / check) at nodes.
- **Reduced motion:** starfield static; camera moves become 160 ms crossfades; pulses/breathing off; celebration reduced to a single brief ring + toast.
- Hold-to-advance has an accessible alternative: `Enter` on the primary button advances immediately when "Require hold" is disabled in Settings, and the segmented control always provides direct state setting.

## 16. Responsive behavior

| Width | Layout |
|---|---|
| ≥ 1280 | rail (collapsible) + canvas + 420 px panel |
| 1024–1279 | rail collapses to icon strip; panel 380 px |
| 768–1023 | no rail (palette/breadcrumb navigation); panel overlays right 360 px with scrim at 20 % |
| < 768 | top bar condensed (breadcrumb + ⋯); bottom dock for zoom/mode; panel = bottom sheet with snap points; plaque becomes one-line; minimap hidden; editor supports content editing and basic moves, with a hint that full layout editing works best on larger screens |

Touch: nodes have ≥ 44 px hit targets; long-press = context menu; two-finger pan/pinch; no hover-only information (tooltips become tap-to-preview on first tap, second tap opens the panel).

## 17. Copy and tone

Short, calm, a touch of wonder; never cutesy. Examples: "Light the first star.", "Next up", "Hold to advance", "This path is still dark — master {prereq} to light it.", "Constellation complete." All strings live in `src/copy/en.ts`.

## 18. Extensibility notes (do not build in v1)
- Remote `Repository` + auth + sync.
- AI roadmap generation behind an interface `RoadmapGenerator` (`generate(topic, depth): Promise<RoadmapBundle>`).
- Link health checker (server job) populating `linkStatus`.
- Per-node `any`-of unlock rules; edge `bend`; RTL + Persian locale; QR share.
- Spaced-repetition / review reminders; streaks and focus-session timer.

## 19. Testing strategy

- **Unit (Vitest):** all of `lib/graph`, `lib/schema` (including migrations), `lib/share`, outline parser, resource-type detection.
- **Component (Testing Library):** NodePanel (states, parts, resources), Inspector forms, CommandPalette filtering.
- **E2E (Playwright), see §22 flows**, run on Chromium + WebKit; screenshot assertions for 6 key screens (Observatory, Galaxy, Constellation explore, Constellation edit, Node panel, Command palette) with animation disabled.
- **Content validation:** CI runs `validate:content` (schemas, no cycles, every node has ≥ 1 resource, every resource URL http(s)) and a scheduled `check:links` job.
- **Performance:** Playwright trace + a scripted 300-node fixture pan/zoom measuring dropped frames; Lighthouse CI budgets.
- **Accessibility:** `axe-core` in e2e on every key screen; manual keyboard-only pass checklist in `PROGRESS.md`.

## 20. Seed content requirements

- Ship the **ML Roadmap** template (Appendix A) as `content/templates/ml-roadmap.json`, validated by Zod, with hand-tuned node coordinates producing a beautiful constellation per group (not a grid). Each constellation has a ghost outline polyline.
- Ship a **Blank** template and a small **"Getting Started"** demo roadmap (1 constellation, 6 nodes) that teaches the app: nodes whose bodies explain hold-to-advance, parts, links, and editing.
- Templates are versioned (`templateVersion`); "Add to library" copies with fresh IDs and records `origin`.

## 21. Milestones

| # | Milestone | Exit criteria |
|---|---|---|
| M0 | Scaffold | Next.js + TS strict + Tailwind tokens + lint/test/CI, fonts, theme switching, empty `SkyShell` |
| M1 | Atmosphere | Starfield, aurora, vignette, noise, parallax, reduced-motion variant; glass primitives; Storybook-less "kitchen sink" route `/dev/ui` |
| M2 | Data core | Zod schemas, migrations, Dexie repo, stores, `lib/graph` with tests, template loader |
| M3 | Graph renderer | GraphCanvas, camera (pan/zoom/flyTo), NodeGlyph states, edges (lit/unlit/draw-in), labels, semantic zoom, minimap |
| M4 | Explore interactions | Select, hover tooltips, hold-to-advance, unlock cascade + celebration, plaque, undo toasts, keyboard nav |
| M5 | Node panel | Panel/sheet, parts checklist, resources UI, notes, deep links |
| M6 | Navigation | Observatory, Galaxy, route-driven camera choreography, rail, breadcrumb, command palette |
| M7 | Editor | Tool dock, add/move/connect/delete, inspector, resource & part editors, undo/redo, auto-layout, constellation/roadmap dialogs |
| M8 | Import/Export/Share | JSON bundle, outline importer, share link + viewer, poster export, templates gallery + ML template |
| M9 | Polish | Sound (optional), high-contrast, responsive pass, a11y audit, perf audit, empty/error states, copy pass |
| M10 | Release | Docs (README), attribution, e2e green, Lighthouse budgets met, PWA offline caching (service worker via Serwist or equivalent) |

## 22. Acceptance flows (must have e2e coverage)

1. First run → empty Observatory → "Add template: ML Roadmap" → Galaxy shows 8 constellations.
2. Open "Deep Learning" → fly-in animation completes → nodes/edges visible; locked/available states correct per prerequisites.
3. Hold-to-advance a root node to mastered → successors wake up, edge lights, plaque level increases, Undo restores previous state.
4. Open a node → check parts → status auto-becomes in progress → open a resource link (new tab, `rel` correct).
5. Switch to Edit mode → add a node, connect it (attempt a cyclic connection is rejected with reason), add a part with a resource link, move it, undo/redo.
6. Create a new roadmap from scratch via outline importer → preview → commit → tree appears with edges.
7. Export JSON → wipe data → import → state and progress restored.
8. Create share link → open `/view#d=…` in a fresh context → read-only view renders → "Copy to my library" works.
9. Command palette: find a node by title and fly to it.
10. Reduced-motion emulation: no camera tween, no starfield animation; all flows still pass.
11. Keyboard-only: navigate to a node, open panel, advance state, close panel, switch constellation.
12. Mobile viewport (390×844): open constellation, tap node → bottom sheet, snap points work, pinch zoom works.

---

## Appendix A — ML Roadmap template (content spec)

Authoring rules for the agent: every node needs `summary`, a markdown `body` (why it matters + what "mastered" means, in original words), **2–5 `parts`** (with their own links where useful), and **≥ 1 node-level resource** (exactly one `primary`). Use only the sources below (all well-known, public); run `check:links` and drop or replace any that fail. Coordinates are authored by hand per constellation (world 2000×1200, roots near the bottom). Cross-constellation prerequisites are marked `(↗)`.

Legend: `id — Title [kind/tier/maxRank] ← requires`

### 1. Mathematical Foundations — glyph: atom
- `la-vec` — Vectors & Matrices [skill/1/2] ← —  
  Parts: vector operations & geometry; matrix multiplication as transformation; linear systems  
  Links: 3Blue1Brown *Essence of Linear Algebra* (https://www.3blue1brown.com/topics/linear-algebra) ★; *Mathematics for Machine Learning* (https://mml-book.github.io/)
- `la-eig` — Eigenvalues & SVD [skill/2/2] ← la-vec  
  Links: MIT 18.06 Linear Algebra, Gilbert Strang (https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/) ★
- `calc-1` — Differential Calculus [skill/1/2] ← —  
  Links: 3Blue1Brown *Essence of Calculus* (https://www.3blue1brown.com/topics/calculus) ★
- `calc-n` — Multivariable Calculus & Gradients [skill/2/2] ← calc-1, la-vec  
  Links: Khan Academy Multivariable Calculus (https://www.khanacademy.org/math/multivariable-calculus) ★
- `prob` — Probability [skill/1/3] ← —  
  Links: Harvard Stat 110 (https://projects.iq.harvard.edu/stat110) ★; Seeing Theory (https://seeing-theory.brown.edu/)
- `stats` — Statistics & Inference [skill/2/2] ← prob  
  Links: *Think Stats* (https://greenteapress.com/wp/think-stats-2e/) ★
- `info` — Information Theory Basics [skill/2/1] ← prob  
  Links: MacKay, *Information Theory, Inference, and Learning Algorithms* (http://www.inference.org.uk/mackay/itila/) ★
- `optim` — Convex & Numerical Optimization [skill/3/2] ← calc-n  
  Links: Boyd & Vandenberghe, *Convex Optimization* (https://web.stanford.edu/~boyd/cvxbook/) ★
- `math-key` — Math for ML (keystone) [milestone/4/1] ← la-eig, calc-n, stats, optim  
  Links: *Mathematics for Machine Learning* (https://mml-book.github.io/) ★

### 2. Programming & Data — glyph: code
- `py` — Python Core [skill/1/3] ← — · https://docs.python.org/3/tutorial/ ★
- `np` — NumPy [skill/1/2] ← py · https://numpy.org/doc/stable/user/absolute_beginners.html ★
- `pd` — pandas [skill/2/2] ← np · https://pandas.pydata.org/docs/user_guide/10min.html ★
- `viz` — Data Visualization [skill/2/2] ← pd · https://matplotlib.org/stable/tutorials/index.html ★
- `sql` — SQL for Data [skill/1/2] ← — · https://sqlbolt.com/ ★
- `git` — Git & Reproducibility [skill/1/2] ← — · https://git-scm.com/book/en/v2 ★
- `eda-proj` — Project: Exploratory Data Analysis [project/3/1] ← viz, sql · https://www.kaggle.com/learn ★

### 3. Classical Machine Learning — glyph: chart
- `ml-core` — The Learning Problem & Bias–Variance [skill/1/2] ← stats (↗) · https://www.statlearning.com/ ★ (*An Introduction to Statistical Learning*)
- `linreg` — Linear Regression [skill/1/2] ← ml-core, calc-n (↗) · https://www.coursera.org/specializations/machine-learning-introduction ★
- `logreg` — Logistic Regression & Classification [skill/2/2] ← linreg
- `eval` — Evaluation & Validation [skill/2/2] ← ml-core · https://scikit-learn.org/stable/modules/cross_validation.html ★
- `trees` — Trees & Ensembles [skill/2/3] ← eval · https://xgboost.readthedocs.io/ ; https://scikit-learn.org/stable/modules/ensemble.html ★
- `svm-knn` — SVMs & k-NN [skill/2/1] ← eval · https://scikit-learn.org/stable/modules/svm.html ★
- `unsup` — Clustering & PCA [skill/2/2] ← ml-core, la-eig (↗) · https://scikit-learn.org/stable/modules/clustering.html ★
- `feat` — Feature Engineering [skill/2/2] ← eval, pd (↗) · https://scikit-learn.org/stable/modules/preprocessing.html ★
- `tab-proj` — Project: Tabular Competition [project/3/1] ← trees, feat · https://www.kaggle.com/competitions ★

### 4. Deep Learning — glyph: brain
- `mlp` — Neurons & MLPs [skill/1/2] ← logreg (↗) · https://d2l.ai/ ★
- `bprop` — Backpropagation [skill/2/3] ← mlp, calc-n (↗) · https://karpathy.ai/zero-to-hero.html ★ ; https://github.com/karpathy/micrograd
- `dl-opt` — Optimizers & Training Dynamics [skill/2/2] ← bprop, optim (↗) · https://www.deeplearningbook.org/ (Part II) ★
- `reg` — Regularization & Normalization [skill/2/2] ← mlp · https://www.deeplearningbook.org/ (ch. 7) ★
- `torch` — PyTorch Fluency [skill/2/3] ← mlp, np (↗) · https://pytorch.org/tutorials/ ★ ; https://course.fast.ai/
- `cnn` — Convolutional Networks [skill/3/2] ← torch, reg · https://cs231n.github.io/ ★
- `rnn` — Sequence Models (RNN/LSTM) [skill/2/2] ← torch · https://d2l.ai/chapter_recurrent-neural-networks/index.html ★
- `attn` — Attention & Transformers [skill/3/3] ← bprop, torch · https://jalammar.github.io/illustrated-transformer/ ★ ; https://arxiv.org/abs/1706.03762
- `gpt-proj` — Project: Train a Small GPT [project/4/1] ← attn · https://github.com/karpathy/nanoGPT ★ ; https://karpathy.ai/zero-to-hero.html

### 5. Computer Vision — glyph: eye
- `cv-arch` — Modern CNN Architectures [skill/2/2] ← cnn (↗) · ResNet https://arxiv.org/abs/1512.03385 ★
- `cv-aug` — Data Augmentation & Transfer Learning [skill/2/2] ← cnn (↗) · https://pytorch.org/tutorials/beginner/transfer_learning_tutorial.html ★
- `cv-det` — Object Detection [skill/3/2] ← cv-arch · YOLO https://arxiv.org/abs/1506.02640 ★
- `cv-seg` — Segmentation [skill/3/2] ← cv-arch · U-Net https://arxiv.org/abs/1505.04597 ★
- `cv-vit` — Vision Transformers [skill/3/1] ← cv-arch, attn (↗) · https://arxiv.org/abs/2010.11929 ★
- `cv-proj` — Project: Train & Evaluate a Detector [project/4/1] ← cv-det, cv-aug · https://cs231n.github.io/ ★

### 6. NLP & Large Language Models — glyph: chat
- `nlp-tok` — Tokenization & Text Pipelines [skill/1/2] ← py (↗) · https://huggingface.co/learn/llm-course ★
- `nlp-emb` — Embeddings [skill/2/2] ← nlp-tok, mlp (↗) · word2vec https://arxiv.org/abs/1301.3781 ★
- `nlp-tf` — Transformers in Depth [skill/3/2] ← attn (↗), nlp-emb · https://web.stanford.edu/class/cs224n/ ★
- `nlp-ft` — Pretraining & Fine-tuning [skill/3/3] ← nlp-tf · LoRA https://arxiv.org/abs/2106.09685 ★ ; https://huggingface.co/learn/llm-course
- `nlp-rag` — Retrieval-Augmented Generation [skill/3/2] ← nlp-emb · https://arxiv.org/abs/2005.11401 ★
- `nlp-align` — Alignment & Evaluation [skill/3/2] ← nlp-ft · InstructGPT https://arxiv.org/abs/2203.02155 ★
- `nlp-proj` — Project: Domain Assistant with RAG [project/4/1] ← nlp-rag, nlp-ft · https://huggingface.co/learn/llm-course ★

### 7. Reinforcement Learning — glyph: rocket
- `rl-mdp` — MDPs & Bellman Equations [skill/2/2] ← prob (↗) · Sutton & Barto http://incompleteideas.net/book/the-book-2nd.html ★
- `rl-tab` — Dynamic Programming, Monte Carlo, TD [skill/2/3] ← rl-mdp · same book ★
- `rl-dqn` — Q-Learning & DQN [skill/3/2] ← rl-tab, torch (↗) · https://arxiv.org/abs/1312.5602 ★
- `rl-pg` — Policy Gradients [skill/3/2] ← rl-tab, bprop (↗) · https://spinningup.openai.com/ ★
- `rl-ppo` — PPO & Actor-Critic [skill/3/2] ← rl-pg · https://arxiv.org/abs/1707.06347 ★
- `rl-proj` — Project: Solve a Control Environment [project/4/1] ← rl-dqn, rl-ppo · https://spinningup.openai.com/ ★

### 8. MLOps & Engineering — glyph: gear
- `ops-docker` — Containers [skill/1/2] ← git (↗) · https://docs.docker.com/get-started/ ★
- `ops-track` — Experiment Tracking [skill/2/2] ← torch (↗) · https://docs.wandb.ai/ ; https://mlflow.org/docs/latest/ ★
- `ops-data` — Data & Model Versioning [skill/2/2] ← git (↗) · https://dvc.org/doc ★
- `ops-serve` — Model Serving & APIs [skill/2/2] ← ops-docker · https://fastapi.tiangolo.com/ ★
- `ops-mon` — Monitoring & Drift [skill/3/2] ← ops-serve, ops-track · https://madewithml.com/ ★
- `ops-e2e` — Project: End-to-End ML System [project/4/1] ← ops-mon, ops-data · https://fullstackdeeplearning.com/ ★ ; https://madewithml.com/

Cross-links to render as beacons include: `stats→ml-core`, `calc-n→linreg`, `la-eig→unsup`, `pd→feat`, `logreg→mlp`, `attn→cv-vit`, `attn→nlp-tf`, `bprop→rl-pg`, `torch→rl-dqn`, `git→ops-docker`.

## Appendix B — Extra template stubs (stretch)
Outline-only stubs for future templates, authored the same way after M8: **Embedded Systems & Robotics** (control theory, microcontrollers, RTOS, sensor fusion, ROS 2, SLAM), **Web Development**, **Linux & Systems Programming**. Do not invent links; research and verify each source before adding.

## Appendix C — Naming and branding
Product name: **Constellate**. Tagline: *Chart what you learn.* Logo: a small four-point star connected by two thin lines to two dimmer stars (original mark, SVG). Favicon: the lit star on `--sky-1`.
