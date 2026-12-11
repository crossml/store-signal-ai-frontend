"use client";

import { useEffect, useState } from "react";
import { IconMail } from "@tabler/icons-react";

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
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SocialAIPlatformOptions } from "@/lib/config";
import { cn } from "@/lib/utils";
import {
  DisconnectEmailChannel,
  FetchEmailChannel,
} from "@/redux/api-slice/email-channel-slice";
import {
  disconnectSocialAccount,
  fetchSocialAccountsSubscriptions,
} from "@/redux/api-slice/social-ai-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

type Connected = { id: string; name: string; channel: string };

/**
 * What the store still has connected on a locked page (the mailbox, or the
 * Meta accounts), each with Disconnect: a plan without the channel needs it
 * gone first, and the settings page itself is locked. The disconnect calls
 * aren't plan-gated. Shows nothing when nothing is connected.
 */
export function DisconnectAccounts({ source }: { source: "email" | "social" }) {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const mailbox = useAppSelector(
    (state) => state.GetEmailChannelReducer.channel,
  );
  const social = useAppSelector(
    (state) =>
      state.GetSocialAIReducer.FetchSocialAccountSubscriptionsState
        .FetchSocialAccountsSubscriptionsData?.results,
  );
  const [pending, setPending] = useState<Connected | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!storeCode) return;
    if (source === "email") dispatch(FetchEmailChannel({ storeCode }));
    else dispatch(fetchSocialAccountsSubscriptions({ storeCode }));
  }, [dispatch, storeCode, source]);

  // The same accounts the plan check counts: connected and not disconnected.
  const accounts: Connected[] =
    source === "email"
      ? mailbox
        ? [{ id: "email", name: mailbox.email, channel: "email" }]
        : []
      : (social ?? [])
          .filter((account) => account.is_active && !account.disconnected_at)
          .map((account) => ({
            id: String(account.id),
            name: account.name || account.username,
            channel: account.channel_type,
          }));
  if (accounts.length === 0) return null;

  const disconnect = async () => {
    if (!pending || !storeCode) return;
    setBusy(true);
    try {
      if (pending.channel === "email") {
        await dispatch(DisconnectEmailChannel({ storeCode })).unwrap();
      } else {
        await dispatch(
          disconnectSocialAccount({ storeCode, accountId: pending.id }),
        ).unwrap();
        // A Facebook page takes its Instagram account with it: reload all.
        dispatch(fetchSocialAccountsSubscriptions({ storeCode }));
      }
      setPending(null);
    } catch {
      // The thunk already shows the error toast.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-foreground">Still Connected</p>
        <p className="text-xs text-muted-foreground">
          To choose a plan without this, disconnect it here first.
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border bg-background text-left">
        {accounts.map((account) => {
          const platform = SocialAIPlatformOptions[account.channel];
          const Icon = platform?.icon ?? IconMail;
          return (
            <li
              key={`${account.channel}-${account.id}`}
              className="flex items-center gap-3 px-4 py-3"
            >
              <Icon
                className={cn(
                  "size-5 shrink-0",
                  platform?.color ?? "text-muted-foreground",
                )}
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">
                  {account.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {platform?.label ?? "Email"}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => setPending(account)}
              >
                Disconnect
              </Button>
            </li>
          );
        })}
      </ul>

      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => !open && !busy && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect {pending?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The AI stops replying on it. You can connect it again on a plan
              that includes it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                // Stay open until the call ends; it closes on success.
                event.preventDefault();
                disconnect();
              }}
            >
              {busy && <Spinner className="size-4" />}
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
