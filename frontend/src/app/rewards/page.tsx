import type { Metadata } from "next";
import { Suspense } from "react";
import { RewardsFallback, RewardsView } from "@/features/rewards/RewardsView";

export const metadata: Metadata = { title: "Rewards" };

export default function RewardsPage() {
  return (
    <Suspense fallback={<RewardsFallback />}>
      <RewardsView />
    </Suspense>
  );
}
