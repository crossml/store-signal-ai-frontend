import { AccessGate } from "@/components/custom/access-gate";
import { PlanGate } from "@/components/custom/plan-gate";

/** Brand voice (guidance): store setup, so owner and manager, on a plan with workflow customisation. Gated here so every screen under it is covered. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AccessGate permission="setup">
      <PlanGate feature="workflow_customisation">{children}</PlanGate>
    </AccessGate>
  );
}
