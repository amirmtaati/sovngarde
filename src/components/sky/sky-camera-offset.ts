"use client";

import { createContext, type RefObject } from "react";
import type { Point } from "@/lib/schema/records";

export const SkyCameraOffset = createContext<RefObject<Point> | null>(null);
