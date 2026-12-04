"use client";

import type { ReactNode } from "react";
import { Cursor } from "./Cursor";
import { Hud, type HudSection } from "./Hud";
import "lenis/dist/lenis.css";

export function GlobalMotion({ children, firstSection }: { children: ReactNode; firstSection: HudSection }) {
  return (
    <>
      {children}
      <Hud firstSection={firstSection} />
      <Cursor />
    </>
  );
}
