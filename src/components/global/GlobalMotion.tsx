"use client";

import { useEffect, type ReactNode } from "react";
import { connectGlobalMotion } from "@/lib/scroll";
import { Cursor } from "./Cursor";
import { Hud, type HudSection } from "./Hud";
import "lenis/dist/lenis.css";

export function GlobalMotion({ children, firstSection }: { children: ReactNode; firstSection: HudSection }) {
  useEffect(connectGlobalMotion, []);
  return (
    <>
      {children}
      <Hud firstSection={firstSection} />
      <Cursor />
    </>
  );
}
