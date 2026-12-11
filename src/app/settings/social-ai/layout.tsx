import { DisconnectAccounts } from "@/components/custom/disconnect-accounts";
import { PlanGate } from "@/components/custom/plan-gate";

/**
 * Social AI settings (connected accounts and the rest) need a plan with
 * Social AI. Without it, the upgrade page lists what is still connected.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <PlanGate
      feature="social_ai"
      footer={<DisconnectAccounts source="social" />}
    >
      {children}
    </PlanGate>
  );
}
