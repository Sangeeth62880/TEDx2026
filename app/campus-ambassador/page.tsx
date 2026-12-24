import type { Metadata } from "next";
import { AmbassadorPortal } from "@/components/AmbassadorPortal";

export const metadata: Metadata = {
  title: "Campus Ambassador",
  description: "Campus Ambassador portal for TEDxCUSAT: get your referral code and ticket link, track your referrals and see the leaderboard.",
};

export default function CampusAmbassadorPage() {
  return <AmbassadorPortal track="ca" />;
}
