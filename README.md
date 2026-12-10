# Sovngarde

_Chart what you learn._

Sovngarde is a local-first dashboard and editor for learning roadmaps. Skills appear as stars, prerequisites connect them, and related skills form constellations. The project targets exploring and authoring roadmaps, tracking progress, attaching references to skills and their parts, and sharing roadmaps without an account.

The home page has a layered starfield, pointer parallax, drifting auroras, and four themes: Frost, Ember, Verdant, and Void. The sky respects your system’s reduced-motion preference. Theme selection lasts while the app is open and resets on a full reload. Open [the interface preview](http://localhost:3000/dev/ui) after starting the dev server to try the glass components.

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
pnpm build
pnpm exec playwright install --with-deps chromium webkit
pnpm test:e2e
```

The Playwright browser tests run against the production build. GitHub Actions runs these checks on pushes to `main` and on pull requests.

## Repository guide

| Path                  | Contents                                            |
| --------------------- | --------------------------------------------------- |
| `src/app/`            | Next.js App Router entry points and root layout     |
| `src/components/sky/` | The persistent sky, atmosphere, and theme preview   |
| `src/components/ui/`  | Shared glass buttons and dialogs                    |
| `src/styles/`         | Tailwind CSS v4, design tokens, and theme overrides |
| `src/lib/motion/`     | Shared animation timings and spring presets         |
| `src/copy/`           | English interface copy                              |
| `tests/`              | Vitest component and Playwright browser tests       |

The design calls for a custom SVG graph, a Canvas 2D sky, and separate roadmap structure and learner progress records in IndexedDB. See [SPEC.md](SPEC.md) for product and architecture requirements, [AGENT.md](AGENT.md) for development conventions, and [PROGRESS.md](PROGRESS.md) for milestone status.
