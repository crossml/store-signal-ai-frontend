import { AccessGate } from "@/components/custom/access-gate";
import { PlanGate } from "@/components/custom/plan-gate";

/** Live Support: roles that work conversations, on a plan with live chat. Gated here so every screen under it is covered. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AccessGate permission="conversations">
      <PlanGate feature="live_chat">{children}</PlanGate>
    </AccessGate>
  );
}
