import type { Metadata } from "next";
import { Cursor } from "@/components/global/Cursor";
import { AmbassadorPortal } from "@/components/AmbassadorPortal";

export const metadata: Metadata = {
  title: "Ambassador Program",
  description: "Join the TEDxCUSAT Ambassador Program, get your personal referral code and ticket link, and track your referrals.",
};

export default function AmbassadorPage() {
  return (
    <>
      <Cursor />
      <AmbassadorPortal />
    </>
  );
}
