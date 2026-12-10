import { useEffect, useRef } from "react";
import { useMotionPrefs } from "@/lib/motion/use-motion-prefs";

export function MasterySparks() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { reduced } = useMotionPrefs();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || reduced) return;
    const color = getComputedStyle(canvas).color;
    const start = performance.now();
    let frame = 0;
    function draw(now: number) {
      if (!ctx) return;
      const t = Math.min(1, (now - start) / 700);
      ctx.clearRect(0, 0, 180, 180);
      ctx.fillStyle = color;
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6,
          r = (45 + (i % 3) * 13) * (1 - (1 - t) ** 2);
        ctx.beginPath();
        ctx.arc(
          90 + r * Math.cos(angle),
          90 + r * Math.sin(angle),
          2 - t,
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);
  return reduced ? null : (
    <foreignObject x="-90" y="-90" width="180" height="180">
      <canvas width="180" height="180" ref={ref} />
    </foreignObject>
  );
}
