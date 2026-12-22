"use client";
import { createContext } from "react";
import type { Roadmap } from "@/lib/schema/records";

export const SkyTheme = createContext<{
  theme: Roadmap["theme"];
  setTheme: (theme: Roadmap["theme"]) => void;
}>({ theme: "frost", setTheme: () => undefined });
