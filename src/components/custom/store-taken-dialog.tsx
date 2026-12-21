"use client";

import { signOut } from "next-auth/react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { StoreHolder } from "@/redux/api-slice/stores-slice";

/**
 * Shown when a Shopify store can't be connected here because it is active
 * in another StoreSignal account: names that account (company and hidden
 * owner email) and offers to log in to it. A store is active in one
 * account at a time; it must be deactivated there first.
 */
export function StoreTakenDialog({
  holder,
  onClose,
}: {
  holder: StoreHolder | null;
  onClose: () => void;
}) {
  return (
    <AlertDialog open={!!holder} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            This Store Is Connected To Another Account
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              <p>
                <span className="font-medium break-all text-foreground">
                  {holder?.store_name || holder?.shop}
                </span>{" "}
                is active in the StoreSignal account of{" "}
                <span className="font-medium text-foreground">
                  {holder?.company_name}
                </span>
                {holder?.owner_email && (
                  <>
                    {" "}
                    (
                    <span className="font-medium text-foreground">
                      {holder.owner_email}
                    </span>
                    )
                  </>
                )}
                .
              </p>
              <p>
                Log in to that account, or deactivate the store there from
                Settings → Stores. Then connect it here.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
          <AlertDialogAction onClick={() => signOut({ callbackUrl: "/login" })}>
            Log In To That Account
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
