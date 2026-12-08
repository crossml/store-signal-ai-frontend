import Link from "next/link";
import { IconMessage2, IconPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { usePlanFeature } from "@/hooks/use-plan-feature";
import { KNOWLEDGE_TEST_AI_HREF } from "@/lib/config";

/** The buttons beside the Knowledge heading: open the Test AI page, and add knowledge. */
export function KnowledgeHeadingActions({
  showTest,
  canEdit,
}: {
  /** Hidden while the library is empty. */
  showTest: boolean;
  canEdit: boolean;
}) {
  // Test AI is on plans with knowledge base testing.
  const testing = usePlanFeature("knowledge_testing");
  return (
    <div className="flex items-center gap-2">
      {showTest && testing && (
        <Button variant="outline" size="sm" asChild>
          <Link href={KNOWLEDGE_TEST_AI_HREF}>
            <IconMessage2 className="size-4" />
            Test AI
          </Link>
        </Button>
      )}
      {canEdit && (
        <Button size="sm" asChild data-tour="knowledge-add">
          <Link href="/knowledge/new">
            <IconPlus className="size-4" />
            <span className="sm:hidden">Add</span>
            <span className="max-sm:hidden">Add Knowledge</span>
          </Link>
        </Button>
      )}
    </div>
  );
}
