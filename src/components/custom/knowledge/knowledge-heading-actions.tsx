import Link from "next/link";
import { IconMessage2, IconPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { usePlanFeature } from "@/hooks/use-plan-feature";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  KNOWLEDGE_TEST_AI_HREF,
  KNOWLEDGE_TEST_AI_NEEDS_DATA_HINT,
} from "@/lib/config";

/** The buttons beside the Knowledge heading: open the Test AI page, and add knowledge. */
export function KnowledgeHeadingActions({
  testDisabled,
  canEdit,
}: {
  /** True when the store has no products and no knowledge: nothing to test. */
  testDisabled: boolean;
  canEdit: boolean;
}) {
  // Test AI is on plans with knowledge base testing.
  const testing = usePlanFeature("knowledge_testing");
  return (
    <div className="flex items-center gap-2">
      {testing &&
        (testDisabled ? (
          // A disabled button gets no hover, so the span carries the hint.
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} className="inline-flex">
                <Button variant="outline" size="sm" disabled>
                  <IconMessage2 className="size-4" />
                  Test AI
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{KNOWLEDGE_TEST_AI_NEEDS_DATA_HINT}</TooltipContent>
          </Tooltip>
        ) : (
          <Button variant="outline" size="sm" asChild>
            <Link href={KNOWLEDGE_TEST_AI_HREF}>
              <IconMessage2 className="size-4" />
              Test AI
            </Link>
          </Button>
        ))}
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
