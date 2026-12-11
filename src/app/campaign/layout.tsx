import { AccessGate } from "@/components/custom/access-gate";
import { PlanGate } from "@/components/custom/plan-gate";

/** Campaigns and templates: marketing, so owner and manager, on a plan with WhatsApp. Gated here so every screen under it is covered. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AccessGate permission="marketing">
      <PlanGate feature="whatsapp">{children}</PlanGate>
    </AccessGate>
  );
}
