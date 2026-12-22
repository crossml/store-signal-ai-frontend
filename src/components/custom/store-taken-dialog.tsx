"use client";

import { signOut } from "next-auth/react";
import { IconExternalLink } from "@tabler/icons-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { StoreHolder } from "@/redux/api-slice/stores-slice";

/**
 * Shown when a Shopify store can't be connected here because it is active
 * in another StoreSignal account: names that account (company and hidden
 * owner email) and gives both ways on. A store is active in one account at
 * a time: log in to that account, or uninstall the StoreSignal app from the
 * store on Shopify (which deactivates it there) and install it again here.
 */
export function StoreTakenDialog({
  holder,
  onClose,
}: {
  holder: StoreHolder | null;
  onClose: () => void;
}) {
  const storeName = holder?.store_name || holder?.shop;

  return (
    <AlertDialog open={!!holder} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">
            {storeName} Is Connected To Another Account
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3">
              <p>
                <span className="font-medium break-words text-foreground">
                  {storeName}
                </span>{" "}
                is already active in another StoreSignal account,{" "}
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
                . A store can only be active in one account at a time.
              </p>
              <p>You can:</p>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                <li>
                  <span className="font-medium text-foreground">
                    Log in to that account
                  </span>{" "}
                  and keep using the store there.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Uninstall the StoreSignal app
                  </span>{" "}
                  from {storeName} on Shopify. This turns the store off in the
                  other account. Then install the app again while you are logged
                  in here.
                </li>
              </ul>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
          {holder?.uninstall_url && (
            <Button variant="outline" asChild>
              <a href={holder.uninstall_url} target="_blank" rel="noreferrer">
                Uninstall On Shopify
                <IconExternalLink />
              </a>
            </Button>
          )}
          <Button onClick={() => signOut({ callbackUrl: "/login" })}>
            Log Out And Log In
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
