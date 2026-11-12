import { Suspense } from "react";
import { Dashboard } from "@/features/dashboard/Dashboard";

// The dashboard reads its state from the URL (useSearchParams), so it renders
// on the client inside a Suspense boundary.
export default function HomePage() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
