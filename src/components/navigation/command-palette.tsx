"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSkyNavigation } from "@/components/navigation/sky-navigation";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { effectiveState, makeGraphContext } from "@/lib/graph/progress";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";

const copy = en.navigation;

export function CommandPalette({ switchTheme }: { switchTheme: () => void }) {
  const { navigate } = useSkyNavigation();
  const pathname = usePathname();
  const restoreFocus = useRef(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | SVGElement | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [help, setHelp] = useState(false);
  const [library, setLibrary] = useState<RoadmapBundle[]>([]);
  const [status, setStatus] = useState<"loading" | "unavailable" | "ready">(
    "loading",
  );

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.repeat
      )
        return;
      if (!open && document.querySelector("[role=dialog]")) return;
      event.preventDefault();
      if (!open) {
        const focused = document.activeElement;
        previousFocus.current =
          focused instanceof HTMLElement || focused instanceof SVGElement
            ? focused
            : null;
        setSearch("");
        setHelp(false);
      }
      setOpen(!open);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const db = new SovngardeDatabase();
    const repository = new DexieRepository(db);
    let active = true;
    setStatus("loading");
    setLibrary([]);
    repository
      .listRoadmaps()
      .then((roadmaps) =>
        Promise.all(roadmaps.map(({ id }) => repository.loadRoadmap(id))),
      )
      .then(
        (bundles) => {
          if (active) {
            setLibrary(bundles.filter((bundle) => bundle !== null));
            setStatus("ready");
          }
        },
        () => {
          if (active) setStatus("unavailable");
        },
      )
      .finally(() => db.close());
    return () => {
      active = false;
    };
  }, [open]);

  function select(href: string) {
    restoreFocus.current = false;
    setOpen(false);
    const target = new URL(href, location.origin);
    if (
      target.pathname === location.pathname &&
      target.searchParams.has("node")
    ) {
      window.history.pushState(null, "", target);
      requestAnimationFrame(() =>
        window.dispatchEvent(new Event("sovngarde:node")),
      );
    } else navigate(href);
  }
  const actionOnly = search.startsWith(">");
  const tagOnly = search.startsWith("#");
  return (
    <>
      <GlassButton
        ref={trigger}
        variant="quiet"
        className="palette-trigger"
        aria-label={copy.search}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={() => {
          previousFocus.current = trigger.current;
          setSearch("");
          setHelp(false);
          setOpen(true);
        }}
      >
        <span>{copy.searchButton}</span>
        <kbd>Ctrl K</kbd>
      </GlassButton>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Overlay className="glass-dialog-overlay" />
        <Dialog.Content
          className="glass-panel glass-dialog palette"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (restoreFocus.current) previousFocus.current?.focus();
            restoreFocus.current = true;
          }}
        >
          <Dialog.Title className="sr-only">{copy.search}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {copy.searchHint}
          </Dialog.Description>
          <Command
            label={copy.search}
            shouldFilter={true}
            filter={(value, input, keywords) => {
              const tagsRequested = input.startsWith("#");
              const source = (
                tagsRequested
                  ? (keywords ?? []).join(" ")
                  : `${value} ${(keywords ?? []).join(" ")}`
              ).toLocaleLowerCase();
              if (tagsRequested && !keywords?.length) return 0;
              const needle = input
                .replace(/^[>#]/, "")
                .toLocaleLowerCase()
                .trim();
              if (source.includes(needle)) return 1;
              let offset = 0;
              for (const letter of needle) {
                const index = source.indexOf(letter, offset);
                if (index < 0) return 0;
                offset = index + 1;
              }
              return 0.3;
            }}
          >
            <Command.Input
              aria-label={copy.search}
              placeholder={copy.placeholder}
              value={search}
              onValueChange={setSearch}
            />
            <p className="palette-hint">
              {actionOnly
                ? copy.actions
                : tagOnly
                  ? copy.tags
                  : copy.searchHint}
            </p>
            {help && <p className="palette-help">{copy.shortcutsText}</p>}
            <Command.List>
              <Command.Empty>{copy.noResults}</Command.Empty>
              {!actionOnly && (
                <Command.Group heading={copy.go}>
                  <Command.Item
                    value={en.graph.back}
                    onSelect={() => select("/")}
                  >
                    {en.graph.back}
                  </Command.Item>
                  <Command.Item
                    value={en.graph.preview}
                    onSelect={() => select("/dev/graph")}
                  >
                    {en.graph.preview}
                  </Command.Item>
                  <PaletteResults library={library} select={select} />
                </Command.Group>
              )}
              {!tagOnly && (
                <Command.Group heading={copy.actions}>
                  {(pathname?.startsWith("/r/") ||
                    pathname === "/dev/graph") && (
                    <Command.Item
                      value={copy.fit}
                      onSelect={() => {
                        setOpen(false);
                        window.dispatchEvent(new Event("sovngarde:fit"));
                      }}
                    >
                      {copy.fit}
                    </Command.Item>
                  )}
                  <Command.Item
                    value={copy.switchTheme}
                    onSelect={() => {
                      switchTheme();
                      setOpen(false);
                    }}
                  >
                    {copy.switchTheme}
                  </Command.Item>
                  <Command.Item
                    value={copy.shortcuts}
                    onSelect={() => setHelp((value) => !value)}
                  >
                    {copy.shortcuts}
                  </Command.Item>
                </Command.Group>
              )}
            </Command.List>
            {!actionOnly && status !== "ready" && (
              <p className="palette-hint" role="status">
                {en.library[status]}
              </p>
            )}
            <button
              type="button"
              className="palette-close"
              onClick={() => setOpen(false)}
              aria-label={copy.close}
            >
              ×
            </button>
          </Command>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

function PaletteResults({
  library,
  select,
}: {
  library: RoadmapBundle[];
  select: (href: string) => void;
}) {
  return (
    <>
      {library.flatMap((bundle) => {
        const { roadmap, constellations, nodes, edges, progress } = bundle;
        const href = `/r/${roadmap.id}`;
        const titles = new Map(
          constellations.map((group) => [group.id, group.title]),
        );
        const context = makeGraphContext(
          edges,
          progress,
          roadmap.settings.lockMode,
        );
        return [
          <Command.Item
            key={roadmap.id}
            value={`${roadmap.title} ${roadmap.id}`}
            keywords={roadmap.tags}
            onSelect={() => select(href)}
          >
            {roadmap.title}
          </Command.Item>,
          ...constellations.map((group) => (
            <Command.Item
              key={group.id}
              value={`${group.title} ${group.id} ${roadmap.title}`}
              keywords={roadmap.tags}
              onSelect={() => select(`${href}/${group.id}`)}
            >
              {group.title}
              <small>{roadmap.title}</small>
            </Command.Item>
          )),
          ...nodes.map((node) => {
            const state = effectiveState(node, context);
            return (
              <Command.Item
                key={node.id}
                value={`${node.title} ${node.id} ${titles.get(node.constellationId)} ${roadmap.title}`}
                keywords={node.tags}
                onSelect={() =>
                  select(`${href}/${node.constellationId}?node=${node.id}`)
                }
              >
                <span className="palette-mark" title={en.graph.states[state]}>
                  {en.graph.stateMarks[state]}
                </span>
                <span>
                  {node.title}
                  <small>
                    {roadmap.title} › {titles.get(node.constellationId)}
                  </small>
                </span>
              </Command.Item>
            );
          }),
        ];
      })}
    </>
  );
}
