"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { IconPlugConnected } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { can } from "@/lib/access-rules";

/**
 * Shown instead of a page while the account has no store yet, so the page's
 * data calls never run (and never fail) before there is one. The owner gets
 * the onboarding drawer over it; the rest of the team sees who to ask.
 */
export function StoreNotConnected() {
  const { data: session } = useSession();
  // The first store is part of onboarding, which is the owner's.
  const canConnect = can(session?.user, undefined);

  return (
    <Empty className="w-full h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconPlugConnected />
        </EmptyMedia>
        <EmptyTitle>Connect Your Shopify Store</EmptyTitle>
        <EmptyDescription>
          Install the StoreSignal app on your Shopify store to start. This page
          fills in once the store is connected.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {canConnect ? (
          <Button asChild>
            <Link href="/settings/store">Connect Store</Link>
          </Button>
        ) : (
          <EmptyDescription>
            Ask your workspace owner to connect the store.
          </EmptyDescription>
        )}
      </EmptyContent>
    </Empty>
  );
}
