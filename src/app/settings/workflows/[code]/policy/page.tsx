import { notFound } from "next/navigation";

import WorkflowPolicy from "@/clients/workflow-policy";
import { PlanGate } from "@/components/custom/plan-gate";

export const metadata = {
  title: "Workflow Policy",
};

// Workflow codes are lower-case words joined by underscores.
const CODE_PATTERN = /^[a-z0-9_]+$/;

export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!CODE_PATTERN.test(code)) notFound();
  return (
    <PlanGate feature="workflow_customisation">
      <WorkflowPolicy code={code} />
    </PlanGate>
  );
}
