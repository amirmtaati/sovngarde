"use client";

import { useContext, useEffect, useRef } from "react";
import { SkyCameraOffset } from "./sky-camera-offset";

const layers = [
  { count: 160, radius: 0.4, opacity: 0.44, offset: 8, cameraFactor: 0.03 },
  { count: 70, radius: 0.8, opacity: 0.65, offset: 14, cameraFactor: 0.07 },
  { count: 24, radius: 1.35, opacity: 0.86, offset: 20, cameraFactor: 0.14 },
];

type Star = {
  x: number;
  y: number;
  radius: number;
  opacity: number;
  phase: number;
  offset: number;
  cameraFactor: number;
};

function makeStars(): Star[] {
  let seed = 41;
  function next() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  }

  return layers.flatMap(({ count, radius, opacity, offset, cameraFactor }) =>
    Array.from({ length: count }, () => ({
      x: next(),
      y: next(),
      radius: radius * (0.8 + next() * 0.35),
      opacity: opacity * (0.65 + next() * 0.35),
      phase: next() * Math.PI * 2,
      offset,
      cameraFactor,
    })),
  );
}

const stars = makeStars();
const idleAfter = 10_000;
const idleFrameInterval = 1000 / 30;
const meteorDuration = 600;

export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  const cameraOffset = useContext(SkyCameraOffset);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const color = getComputedStyle(canvas)
      .getPropertyValue("--star-field")
      .trim();
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastDraw = 0;
    let lastCamera = cameraOffset?.current;
    let lastMove = performance.now();
    let meteorStart = lastMove + 25_000 + Math.random() * 35_000;
    let targetX = 0;
    let targetY = 0;
    let parallaxX = 0;
    let parallaxY = 0;

    function draw(timestamp: number, reduced: boolean) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      const camera = cameraOffset?.current;
      const shiftX = Math.max(-480, Math.min(480, camera?.x ?? 0));
      const shiftY = Math.max(-480, Math.min(480, camera?.y ?? 0));
      for (const star of stars) {
        const twinkle = reduced
          ? 1
          : 0.85 + 0.15 * Math.sin(timestamp / 760 + star.phase);
        context.globalAlpha = star.opacity * twinkle;
        context.beginPath();
        context.arc(
          star.x * width +
            (reduced
              ? 0
              : parallaxX * star.offset + shiftX * star.cameraFactor),
          star.y * height +
            (reduced
              ? 0
              : parallaxY * star.offset + shiftY * star.cameraFactor),
          star.radius,
          0,
          Math.PI * 2,
        );
        context.fill();
      }

      if (!reduced && timestamp >= meteorStart) {
        const progress = (timestamp - meteorStart) / meteorDuration;
        if (progress < 1) {
          const x = width * (0.74 - 0.22 * progress);
          const y = height * (0.13 + 0.12 * progress);
          const gradient = context.createLinearGradient(x + 78, y - 42, x, y);
          gradient.addColorStop(0, "transparent");
          gradient.addColorStop(1, color);
          context.globalAlpha = Math.sin(progress * Math.PI) * 0.65;
          context.strokeStyle = gradient;
          context.beginPath();
          context.moveTo(x + 78, y - 42);
          context.lineTo(x, y);
          context.stroke();
        } else {
          meteorStart = timestamp + 25_000 + Math.random() * 35_000;
        }
      }
      context.globalAlpha = 1;
    }

    function tick(timestamp: number) {
      if (cameraOffset?.current !== lastCamera) {
        lastCamera = cameraOffset?.current;
        lastMove = timestamp;
      }
      if (
        timestamp - lastMove < idleAfter ||
        timestamp - lastDraw >= idleFrameInterval
      ) {
        parallaxX += (targetX - parallaxX) * 0.12;
        parallaxY += (targetY - parallaxY) * 0.12;
        draw(timestamp, false);
        lastDraw = timestamp;
      }
      frame = requestAnimationFrame(tick);
    }

    function updatePlayback() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      if (motion.matches) {
        draw(0, true);
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (!canvas || !context) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      if (!document.hidden) draw(performance.now(), motion.matches);
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch" || motion.matches || !width || !height)
        return;
      targetX = (event.clientX / width) * 2 - 1;
      targetY = (event.clientY / height) * 2 - 1;
      lastMove = performance.now();
    }

    function resetPointer() {
      targetX = 0;
      targetY = 0;
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    updatePlayback();
    motion.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetPointer);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener(
        "pointerleave",
        resetPointer,
      );
    };
  }, [cameraOffset]);

  return <canvas ref={ref} className="sky-starfield" />;
}
