import { PlanGate } from "@/components/custom/plan-gate";

/** Social AI settings (connected accounts and the rest) need a plan with Social AI. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <PlanGate feature="social_ai">{children}</PlanGate>;
}
