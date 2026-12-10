import { Starfield } from "./starfield";

export function SkyAtmosphere() {
  return (
    <div className="sky-atmosphere" aria-hidden="true">
      <div className="sky-aurora sky-aurora-first" />
      <div className="sky-aurora sky-aurora-second" />
      <Starfield />
      <div className="sky-vignette" />
      <div className="sky-noise" />
    </div>
  );
}
