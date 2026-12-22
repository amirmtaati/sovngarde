"use client";

import { MotionConfig } from "motion/react";
import { type ReactNode, useId, useRef, useState } from "react";
import { CommandPalette } from "@/components/navigation/command-palette";
import { SkyNavigation } from "@/components/navigation/sky-navigation";
import { en } from "@/copy/en";
import { SkyAtmosphere } from "./sky-atmosphere";
import { SkyCameraOffset } from "./sky-camera-offset";
import { SkyTheme } from "./sky-theme";

type Theme = keyof typeof en.themes;

function isTheme(value: string): value is Theme {
  return Object.hasOwn(en.themes, value);
}

export function SkyShell({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("frost");
  const themeLabelId = useId();
  const cameraOffset = useRef({ x: 0, y: 0 });

  return (
    <MotionConfig reducedMotion="user">
      <SkyTheme.Provider value={{ theme, setTheme }}>
        <SkyCameraOffset.Provider value={cameraOffset}>
          <SkyNavigation>
            <div className="sky-shell min-h-dvh" data-theme={theme}>
              <SkyAtmosphere />
              <header className="sky-header">
                <label htmlFor={themeLabelId}>{en.themeLabel}</label>
                <select
                  id={themeLabelId}
                  value={theme}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (isTheme(value)) setTheme(value);
                  }}
                >
                  {Object.entries(en.themes).map(([id, title]) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
                <CommandPalette
                  switchTheme={() => {
                    const themes = Object.keys(en.themes).filter(isTheme);
                    setTheme(
                      (current) =>
                        themes[(themes.indexOf(current) + 1) % themes.length] ??
                        "frost",
                    );
                  }}
                />
              </header>
              {children}
            </div>
          </SkyNavigation>
        </SkyCameraOffset.Provider>
      </SkyTheme.Provider>
    </MotionConfig>
  );
}
