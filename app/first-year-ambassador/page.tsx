import type { Metadata } from "next";
import { AmbassadorPortal } from "@/components/AmbassadorPortal";

export const metadata: Metadata = {
  title: "First Year Ambassador",
  description: "First Year Ambassador portal for TEDxCUSAT: get your referral code and ticket link, track your referrals and see the leaderboard.",
};

export default function FirstYearAmbassadorPage() {
  return <AmbassadorPortal track="fy" />;
}
