# Constellate progress

- [x] M0 Scaffold — Next.js, strict TypeScript, Tailwind tokens, lint/test/CI, fonts, theme switching, empty SkyShell.
- [ ] M1 Atmosphere — starfield, aurora, vignette, noise, parallax, reduced motion, glass primitives, and `/dev/ui`.
- [ ] M2 Data core — schemas, migrations, repository, stores, graph logic with tests, and template loader.
- [ ] M3 Graph renderer — graph canvas, camera, node and edge states, labels, semantic zoom, and minimap.
- [ ] M4 Explore interactions — selection, tooltips, hold-to-advance, unlock cascade, plaque, undo, and keyboard navigation.
- [ ] M5 Node panel — drawer/sheet, parts, references, notes, and deep links.
- [ ] M6 Navigation — Observatory, Galaxy, camera choreography, rail, breadcrumb, and command palette.
- [ ] M7 Editor — tools, graph editing, inspector, undo/redo, auto-layout, and settings dialogs.
- [ ] M8 Import/Export/Share — bundles, outline import, share viewer, poster export, and templates including ML.
- [ ] M9 Polish — optional sound, high contrast, responsive, accessibility and performance passes, and copy.
- [ ] M10 Release — docs, attribution, end-to-end checks, Lighthouse performance budgets, and offline caching.

## Decisions

- The product is named Constellate as specified. The repository is named `sovngarde`.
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
