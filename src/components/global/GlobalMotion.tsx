"use client";

import type { ReactNode } from "react";
import { Hud } from "./Hud";
import "lenis/dist/lenis.css";

export function GlobalMotion({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Hud />
    </>
  );
}
