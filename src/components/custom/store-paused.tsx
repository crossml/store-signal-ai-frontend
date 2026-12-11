"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  IconBuilding,
  IconCrown,
  IconPlayerPause,
  IconReceipt,
} from "@tabler/icons-react";

import { DisconnectAccounts } from "@/components/custom/disconnect-accounts";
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
import { Typography } from "@/components/ui/typography";
import { can } from "@/lib/access-rules";
import { FetchStaff, UpdateStaff } from "@/redux/api-slice/tenancy-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/**
 * The team members who can open this store, each with Deactivate: a smaller
 * plan allows fewer staff seats, and the staff page itself is paused.
 */
function TeamMembers({ storeCode }: { storeCode: string }) {
  const dispatch = useAppDispatch();
  const staff = useAppSelector((state) => state.GetTenancyReducer.staff);
  // The member waiting for the owner to confirm Deactivate.
  const [pending, setPending] = useState<(typeof staff)[number] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(FetchStaff());
  }, [dispatch]);

  // The seats the plan counts: active staff (not the owner) who can open it.
  const members = staff.filter(
    (member) =>
      member.is_active &&
      !member.is_staff &&
      member.role !== "admin" &&
      (member.all_stores || member.stores.includes(storeCode)),
  );
  if (!members.length) return null;

  const deactivate = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await dispatch(
        UpdateStaff({ id: pending.id, is_active: false }),
      ).unwrap();
      setPending(null);
    } catch {
      // The slice already showed why.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-2 text-left">
      <Typography variant="small" as="p">
        Team Members ({members.length})
      </Typography>
      <ul className="flex flex-col divide-y rounded-lg border">
        {members.map((member) => (
          <li
            key={member.id}
            className="flex items-center justify-between gap-3 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {[member.first_name, member.last_name]
                  .filter(Boolean)
                  .join(" ") || member.email}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {member.email}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPending(member)}
            >
              Deactivate
            </Button>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => !open && !busy && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {pending?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              They can&apos;t sign in to any of your stores, not only this one.
              You can turn them back on in Staff Management after you choose a
              plan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                // Stay open until the call ends; it closes on success.
                event.preventDefault();
                deactivate();
              }}
            >
              {busy && <Spinner className="size-4" />}
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Shown instead of every page while the selected store has no plan (user,
 * 2026-12-10): its widget is hidden, AI replies stop and the portal is
 * closed. The owner can still choose a plan, see payments and invoices,
 * update company info, and bring the store within a smaller plan's limits
 * (disconnect channels, deactivate team members). Staff are told to ask
 * the owner.
 */
export function StorePaused() {
  const { data: session } = useSession();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const storeName = useAppSelector(
    (state) =>
      state.GetStoresReducer.GetStoresState.GetStoresListData.find(
        (store) => store.code === storeCode,
      )?.name,
  );
  const isOwner = can(session?.user, undefined);
  const name = storeName ?? "This store";

  return (
    <div className="flex flex-1 flex-col items-center px-4 pt-6 pb-12 sm:pt-12">
      <div className="flex w-full max-w-[560px] flex-col items-center gap-7 text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-destructive/5 sm:size-30">
          <div className="flex size-16 items-center justify-center rounded-full bg-destructive/10 sm:size-22">
            <IconPlayerPause
              className="size-6 text-destructive sm:size-8"
              aria-hidden
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <p className="text-xs leading-4 font-semibold tracking-[0.6px] text-destructive uppercase">
            No Active Plan
          </p>
          <h1 className="text-[22px] leading-[30px] font-semibold tracking-[-0.5px] sm:text-3xl sm:leading-[38px]">
            {name} Is Paused
          </h1>
          <p className="text-sm leading-[22px] text-muted-foreground sm:text-[15px]">
            {isOwner
              ? "The chat widget is hidden from your store, AI replies have stopped and the helpdesk is closed. Your data is kept, and messages from your channels are still saved. Choose a plan to turn everything back on."
              : "This store has no active plan, so the helpdesk is closed. Ask your store owner to choose a plan."}
          </p>
        </div>

        {isOwner && (
          <>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild className="w-full sm:w-auto">
                <Link href="/settings/billing">
                  <IconCrown data-icon="inline-start" />
                  Choose A Plan
                </Link>
              </Button>
              <Button variant="outline" asChild className="w-full sm:w-auto">
                <Link href="/settings/billing/payments">
                  <IconReceipt data-icon="inline-start" />
                  Payment History
                </Link>
              </Button>
              <Button variant="outline" asChild className="w-full sm:w-auto">
                <Link href="/settings/general">
                  <IconBuilding data-icon="inline-start" />
                  Company Info
                </Link>
              </Button>
            </div>

            {/* A smaller plan may allow fewer channels and seats. */}
            <div className="flex w-full flex-col gap-4">
              <Typography variant="muted" as="p">
                Moving to a smaller plan? Disconnect what it doesn&apos;t
                include and deactivate extra team members first.
              </Typography>
              <DisconnectAccounts source="email" />
              <DisconnectAccounts source="social" />
              {storeCode && <TeamMembers storeCode={storeCode} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
