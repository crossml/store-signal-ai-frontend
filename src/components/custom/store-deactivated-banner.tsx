"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { IconPlugOff } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { can } from "@/lib/access-rules";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hooks";

/**
 * A banner over every page while the selected store is deactivated: its
 * chat is off and Django refuses changes to it. The owner gets a link to
 * Settings → Stores, where it can be activated again.
 */
export function StoreDeactivatedBanner() {
  const { data: session } = useSession();
  const deactivated = useAppSelector((state) => {
    const { selectedStore, GetStoresState } = state.GetStoresReducer;
    return GetStoresState.GetStoresListData.some(
      (store) => store.code === selectedStore && store.is_active === false,
    );
  });
  if (!deactivated) return null;

  return (
    <div
      role="status"
      className={cn(
        "m-4 mb-0 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm",
        BADGE_TONE_STYLES.danger,
      )}
    >
      <IconPlugOff className="size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">This Store Is Deactivated</p>
        <p className="text-xs opacity-90">
          Its chat is off and its pages are view only. Reinstall the app to turn
          the chat back on.
        </p>
      </div>
      {can(session?.user, undefined) && (
        <Button asChild size="sm" variant="outline">
          <Link href="/settings/store">Activate Store</Link>
        </Button>
      )}
    </div>
  );
}
