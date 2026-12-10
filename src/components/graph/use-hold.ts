import { useCallback, useEffect, useRef, useState } from "react";

export function useHold(advance: (id: string) => void) {
  const [charging, setCharging] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    origin.current = null;
    setCharging(null);
  }, []);
  useEffect(() => {
    const events = ["pointerup", "pointercancel", "blur", "pagehide"] as const;
    for (const name of events) window.addEventListener(name, cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      for (const name of events) window.removeEventListener(name, cancel);
      document.removeEventListener("visibilitychange", cancel);
      clearTimeout(timer.current);
    };
  }, [cancel]);
  function start(id: string, point?: { x: number; y: number }) {
    cancel();
    origin.current = point ?? null;
    setCharging(id);
    timer.current = setTimeout(() => {
      cancel();
      advance(id);
    }, 550);
  }
  function move(x: number, y: number) {
    if (
      origin.current &&
      Math.hypot(x - origin.current.x, y - origin.current.y) > 8
    )
      cancel();
  }
  return { charging, start, cancel, move };
}
