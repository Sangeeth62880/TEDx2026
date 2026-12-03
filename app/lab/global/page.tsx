import type { Metadata } from "next";
import { globalCopy } from "@/content/content";
import { GlobalLab } from "./global-lab";

export const metadata: Metadata = {
  title: globalCopy.title,
  robots: { index: false, follow: false },
};

export default function GlobalLabPage() {
  return <GlobalLab />;
}
