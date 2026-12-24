import Dashboard from "@/clients/dashboard";
import { AccessGate } from "@/components/custom/access-gate";
import { Metadata } from "next";

import { tabTitle } from "@/lib/brand";

// "absolute": the root layout's title template skips the page in its own
// segment, so the "| StoreSignal" suffix has to be added here.
export const metadata: Metadata = {
  title: { absolute: tabTitle("Dashboard") },
};

export default function Page() {
  // Everyone lands on "/" after login; a role without team metrics is
  // moved on to the first screen it can open.
  return (
    <AccessGate permission="team_metrics" redirect>
      <Dashboard />
    </AccessGate>
  );
}
