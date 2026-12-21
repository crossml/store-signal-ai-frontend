import { KnowledgeCoveragePage } from "@/components/custom/knowledge/knowledge-coverage-page";
import { PlanGate } from "@/components/custom/plan-gate";

export const metadata = {
  title: "Knowledge Coverage",
};

// Opened by "View All" on the Knowledge Coverage card of the Knowledge screen. The
// knowledge layout already gates it to the roles with knowledge access.
export default function Page() {
  return (
    <PlanGate feature="knowledge_testing">
      <KnowledgeCoveragePage />
    </PlanGate>
  );
}
