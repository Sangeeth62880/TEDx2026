import type { Metadata } from "next";
import { CouponLeaderboard } from "@/components/CouponLeaderboard";

export const metadata: Metadata = {
  title: "Coupon Leaderboard",
  description: "TEDxCUSAT coupon sellers, ranked by coupons sold.",
};

export default function CouponsPage() {
  return <CouponLeaderboard />;
}
