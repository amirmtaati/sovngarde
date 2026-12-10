import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import type { GraphCamera } from "./use-graph-camera";

export function GraphControls({ controls }: { controls: GraphCamera }) {
  return (
    <fieldset className="graph-controls" aria-label={en.graph.controls}>
      <GlassButton
        variant="quiet"
        aria-label={en.graph.zoomOut}
        onClick={() => controls.zoomBy(1 / 1.28)}
      >
        −
      </GlassButton>
      <GlassButton
        variant="quiet"
        aria-label={en.graph.zoomIn}
        onClick={() => controls.zoomBy(1.28)}
      >
        +
      </GlassButton>
      <GlassButton variant="quiet" onClick={controls.fit}>
        {en.graph.fit}
      </GlassButton>
    </fieldset>
  );
}

export function GraphLegend() {
  const states = ["mastered", "in_progress", "available", "locked"] as const;
  return (
    <ul className="graph-legend glass-panel" aria-label={en.graph.legend}>
      {states.map((state) => (
        <li key={state}>
          <span
            className={`graph-legend-mark graph-color-${state}`}
            aria-hidden="true"
          >
            {en.graph.stateMarks[state]}
          </span>
          {en.graph.states[state]}
        </li>
      ))}
    </ul>
  );
}
