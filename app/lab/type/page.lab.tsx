import type { Metadata } from "next";
import { labCopy } from "@/content/content";
import { bodies, displays, monos } from "./candidates";
import { TypeLab } from "./type-lab";

export const metadata: Metadata = {
  title: labCopy.typeTitle,
  robots: { index: false, follow: false },
};

export default function TypeLabPage() {
  return <TypeLab displays={displays} bodies={bodies} monos={monos} />;
}
