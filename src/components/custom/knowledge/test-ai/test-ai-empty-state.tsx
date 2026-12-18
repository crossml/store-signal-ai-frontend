import Link from "next/link";
import { IconMessageQuestion } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** Shown on the Test AI page when the store has no products and no knowledge,
 * so there is nothing for the AI to answer from yet. */
export function TestAiEmptyState({ canAdd }: { canAdd: boolean }) {
  return (
    <Empty className="rounded-xl border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconMessageQuestion />
        </EmptyMedia>
        <EmptyTitle>Nothing to test yet</EmptyTitle>
        <EmptyDescription>
          Your AI has no products or knowledge to answer from. Add some first,
          then come back to test it.
        </EmptyDescription>
      </EmptyHeader>
      {canAdd && (
        <EmptyContent>
          <Button size="sm" asChild>
            <Link href="/knowledge/new">Add Knowledge</Link>
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}
