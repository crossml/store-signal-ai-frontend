import { AccessGate } from "@/components/custom/access-gate";
import { PlanGate } from "@/components/custom/plan-gate";

/** Social AI: marketing, so owner and manager, on a plan with Social AI. Gated here so every screen under it is covered. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AccessGate permission="marketing">
      <PlanGate feature="social_ai">{children}</PlanGate>
    </AccessGate>
  );
}
