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
import { CONNECT_STORE_DESCRIPTION } from "@/lib/config";

/**
 * Shown instead of a page while the account has no store yet. The page's
 * data calls wait until a store is connected, so nothing fails meanwhile.
 */
export function StoreNotConnected() {
  const { data: session } = useSession();
  // Connecting a store needs setup rights.
  const canConnect = can(session?.user, "setup", { write: true });

  return (
    <Empty className="w-full h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconPlugConnected />
        </EmptyMedia>
        <EmptyTitle>Connect Your Store</EmptyTitle>
        <EmptyDescription>
          {CONNECT_STORE_DESCRIPTION} This page fills in once the store is
          connected.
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
