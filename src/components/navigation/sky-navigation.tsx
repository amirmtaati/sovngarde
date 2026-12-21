"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
} from "react";
import { duration } from "@/lib/motion/tokens";

type Exit = (href: string) => (() => void) | undefined;
type Flight = { from: string; to: string };
type Navigation = {
  navigate: (href: string, origin?: HTMLElement) => void;
  cancel: () => void;
  register: (exit: Exit) => () => void;
  flight: RefObject<Flight | null>;
};
const SkyNavigationContext = createContext<Navigation | null>(null);

export function SkyNavigation({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const source = useRef<Exit | null>(null);
  const flight = useRef<Flight | null>(null);
  const pendingFrom = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cleanup = useRef<(() => void) | undefined>(undefined);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    pendingFrom.current = null;
    cleanup.current?.();
    cleanup.current = undefined;
  }, []);

  useEffect(() => {
    const back = () => {
      cancel();
      flight.current = null;
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      cancel();
    };
  }, [cancel]);

  const navigate = useCallback(
    (href: string, origin?: HTMLElement) => {
      cancel();
      const target = new URL(href, location.origin);
      const from = location.pathname;
      const to = target.pathname;
      if (from === to) {
        router.push(href);
        return;
      }
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const finish = () => {
        timer.current = undefined;
        pendingFrom.current = null;
        cleanup.current = undefined;
        flight.current = { from, to };
        router.push(href);
      };
      if (reduced) {
        finish();
        return;
      }
      pendingFrom.current = from;
      const exit = source.current?.(href);
      if (exit) {
        cleanup.current = exit;
        timer.current = setTimeout(finish, duration.slow * 1000);
      } else if (origin && typeof origin.animate === "function") {
        const art = origin.querySelector(".map-art") ?? origin;
        const animation = art.animate(
          [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(1.12)", opacity: 0.65 },
          ],
          {
            duration: duration.base * 1000,
            fill: "none",
            easing: "ease-in-out",
          },
        );
        cleanup.current = () => animation.cancel();
        timer.current = setTimeout(finish, duration.base * 1000);
      } else finish();
    },
    [cancel, router],
  );
  // If a non-participating link or history action changes routes mid-flight,
  // never let the old timer redirect the user later.
  useEffect(() => {
    if (pendingFrom.current && pendingFrom.current !== pathname) cancel();
  }, [pathname, cancel]);

  const register = useCallback((exit: Exit) => {
    source.current = exit;
    return () => {
      if (source.current === exit) source.current = null;
    };
  }, []);

  const navigation = useMemo(
    () => ({ navigate, cancel, register, flight }),
    [navigate, cancel, register],
  );
  return (
    <SkyNavigationContext.Provider value={navigation}>
      {children}
    </SkyNavigationContext.Provider>
  );
}

export function useSkyNavigation() {
  const navigation = useContext(SkyNavigationContext);
  if (!navigation) throw new Error("Missing SkyNavigation provider");
  return navigation;
}

export function useSkyExit(exit: Exit) {
  const { register } = useSkyNavigation();
  const prepare = useEffectEvent(exit);
  useEffect(() => register((href) => prepare(href)), [register]);
}

export function SkyLink({
  href,
  dolly = false,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onNavigate" | "ref"> & {
  href: string;
  dolly?: boolean;
}) {
  const { navigate } = useSkyNavigation();
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Link
      {...props}
      href={href}
      ref={ref}
      onNavigate={(event) => {
        event.preventDefault();
        navigate(href, dolly ? (ref.current ?? undefined) : undefined);
      }}
    />
  );
}
