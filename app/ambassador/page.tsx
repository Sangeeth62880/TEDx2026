import type { Metadata } from "next";
import { AmbassadorChooser } from "@/components/AmbassadorChooser";

export const metadata: Metadata = {
  title: "Ambassador Program",
  description: "Open the TEDxCUSAT Campus Ambassador or First Year Ambassador portal.",
};

export default function AmbassadorPage() {
  return <AmbassadorChooser />;
}
