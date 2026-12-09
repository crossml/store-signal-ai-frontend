"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  formatDate,
  type Cycle,
} from "@/components/custom/billing/billing-format";
import BuyCreditsDialog from "@/components/custom/billing/buy-credits-dialog";
import ChangePlanDialog, {
  type PlanTarget,
} from "@/components/custom/billing/change-plan-dialog";
import {
  CreditsCard,
  CurrentPlanCard,
} from "@/components/custom/billing/current-plan-card";
import PlanGrid from "@/components/custom/billing/plan-grid";
import { PageHeading } from "@/components/custom/page-heading";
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
import { Spinner } from "@/components/ui/spinner";
import {
  CheckoutDismissed,
  openRazorpayCheckout,
} from "@/lib/razorpay-checkout";
import { fetchCreditStatus } from "@/redux/api-slice/ai-usage-slice";
import {
  cancelAutoRenew,
  confirmShopifyReturn,
  createBillingCheckout,
  fetchBillingOverview,
  fetchBillingPlans,
  fetchTopUpPacks,
  verifyBillingPayment,
  type CheckoutRequest,
  type CheckoutResult,
} from "@/redux/api-slice/billing-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

// Re-read billing this long after an unconfirmed payment (ms), so a webhook
// that lands a little later still shows up without a reload.
const RECHECK_AFTER_MS = [4000, 12000];
// Shopify sends the owner back to this page with this query flag.
const SHOPIFY_RETURN_PARAM = "shopify_return";
// A Razorpay approval the backend hasn't confirmed yet (the connection
// dropped, or the tab closed). Confirming is safe to repeat, so it is sent
// again on the rechecks and on the next visit; the webhook and the hourly
// check confirm it anyway, this is only faster.
const UNCONFIRMED_KEY = "billing:unconfirmed-payment";
// After this long the backend's own check has long settled it.
const UNCONFIRMED_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

/** Remember (or forget, with null) an approval not confirmed yet. */
function keepUnconfirmed(result: CheckoutResult | null) {
  try {
    if (result) {
      localStorage.setItem(
        UNCONFIRMED_KEY,
        JSON.stringify({ result, savedAt: Date.now() }),
      );
    } else {
      localStorage.removeItem(UNCONFIRMED_KEY);
    }
  } catch {
    // Storage blocked: the webhook and the hourly check still confirm it.
  }
}

/** The approval still waiting for confirmation, if any and not too old. */
function readUnconfirmed(): CheckoutResult | null {
  try {
    const saved = JSON.parse(localStorage.getItem(UNCONFIRMED_KEY) ?? "null");
    if (!saved?.result || Date.now() - saved.savedAt > UNCONFIRMED_MAX_AGE_MS) {
      return null;
    }
    return saved.result as CheckoutResult;
  } catch {
    return null;
  }
}

/**
 * Plans & Billing: the current plan, every plan to move to (with what each
 * change does), extra credits and past payments. Owner only.
 */
export default function Billing({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const dispatch = useAppDispatch();
  const credits = useAppSelector(
    (state) =>
      state.GetAIUsageReducer.FetchCreditStatusState.FetchCreditStatusData,
  );
  const {
    FetchBillingPlansState,
    FetchTopUpPacksState,
    FetchBillingOverviewState,
  } = useAppSelector((state) => state.GetBillingReducer);
  const plans = FetchBillingPlansState.FetchBillingPlansData;
  const packs = FetchTopUpPacksState.FetchTopUpPacksData;
  const overview = FetchBillingOverviewState.FetchBillingOverviewData;

  // The owner's pick; until then the view follows the cycle they pay on.
  const [pickedCycle, setCycle] = useState<Cycle | null>(null);
  const [target, setTarget] = useState<PlanTarget | null>(null);
  const [packsOpen, setPacksOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  // Which payment is waiting, e.g. "top_up-3", so only its button spins.
  const [busy, setBusy] = useState<string | null>(null);
  // Set before the first await: a fast double click can't start two payments.
  const paying = useRef(false);

  // Plan and credits belong to the picked store; reloaded when it changes.
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const refresh = useCallback(() => {
    if (!storeCode) return;
    dispatch(fetchBillingOverview());
    dispatch(fetchBillingPlans());
    dispatch(fetchCreditStatus({ storeCode }));
  }, [dispatch, storeCode]);

  useEffect(() => {
    refresh();
    dispatch(fetchTopUpPacks());
  }, [dispatch, refresh]);

  /**
   * Send a remembered approval to the backend again; quietly keeps it for
   * the next try when this one fails too.
   */
  const confirmUnconfirmed = useCallback(async () => {
    const result = readUnconfirmed();
    if (!result) return;
    try {
      const verified = await dispatch(verifyBillingPayment(result)).unwrap();
      keepUnconfirmed(null);
      toast.success(verified.message);
    } catch {
      // Still unreachable: the next recheck or visit tries again.
    } finally {
      refresh();
    }
  }, [dispatch, refresh]);

  // A payment approved on an earlier visit whose confirmation never arrived.
  useEffect(() => {
    confirmUnconfirmed();
  }, [confirmUnconfirmed]);

  // Back from Shopify's approval page: have the backend check the charge
  // (never trust the URL), say what happened, then drop the flag so a reload
  // doesn't check again.
  const returnChecked = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has(SHOPIFY_RETURN_PARAM) || returnChecked.current) return;
    returnChecked.current = true;
    params.delete(SHOPIFY_RETURN_PARAM);
    // Shopify adds its own charge id; the backend asks Shopify instead.
    params.delete("charge_id");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
    dispatch(confirmShopifyReturn())
      .unwrap()
      .then(({ result, name, starts_on }) => {
        if (result === "paid") {
          toast.success("Approved on Shopify.", {
            description: `${name} is active now.`,
          });
        } else if (result === "scheduled" && starts_on) {
          toast.success("Approved on Shopify.", {
            description: `${name} starts on ${formatDate(starts_on)}. Until then you keep your current plan.`,
          });
        } else if (result === "pending") {
          toast.info("Shopify hasn't confirmed the charge yet.", {
            description:
              "It will show here in a minute. Please don't buy again.",
          });
          RECHECK_AFTER_MS.forEach((delay) => setTimeout(refresh, delay));
        } else if (result === "declined") {
          toast.warning("The charge wasn't approved on Shopify.", {
            description: "Nothing was charged. Your plan is unchanged.",
          });
        }
      })
      .catch((message) =>
        toast.error("Couldn't check the Shopify charge.", {
          description: typeof message === "string" ? message : undefined,
        }),
      )
      .finally(refresh);
  }, [dispatch, refresh]);

  const currentCycle =
    credits?.plan && !credits.is_free ? credits.billing_cycle : null;
  const cycle: Cycle =
    pickedCycle ?? (currentCycle === "yearly" ? "yearly" : "monthly");

  const enabled = Boolean(overview?.payments_enabled);
  // Billed through Shopify: dialogs name Shopify, never Razorpay.
  const onShopify = overview?.provider === "shopify";
  const onPaidPlan = Boolean(credits?.plan && !credits.is_free);
  // Top-ups are charged in the same currency as the plans.
  const topUpCurrency = plans[0]?.currency ?? packs[0]?.currency ?? "INR";
  // The plan in force, for its team/seat limit on the plan card.
  const currentPlan =
    plans.find((plan) => plan.code === credits?.plan?.code) ?? null;

  /**
   * Start a payment through the company's provider. Shopify: go to Shopify's
   * approval page (it sends the owner back here). Razorpay: open Checkout,
   * then confirm it with the backend.
   */
  const pay = async (request: CheckoutRequest, key: string) => {
    if (paying.current) return;
    paying.current = true;
    setBusy(key);
    let approvedInRazorpay = false;
    let leaving = false;
    try {
      const options = await dispatch(createBillingCheckout(request)).unwrap();
      if (options.provider === "shopify") {
        // The plan in force simply goes on: nothing to approve.
        if (options.kept) {
          toast.success(`You're staying on ${options.description}.`);
          setTarget(null);
          refresh();
          return;
        }
        // Keep the spinner on while the browser moves to Shopify.
        leaving = true;
        window.location.assign(options.confirmation_url);
        return;
      }
      // Close our dialogs so Razorpay's window is in front.
      setTarget(null);
      setPacksOpen(false);
      const result = await openRazorpayCheckout(options);
      approvedInRazorpay = true;
      keepUnconfirmed(result);
      const verified = await dispatch(verifyBillingPayment(result)).unwrap();
      keepUnconfirmed(null);
      if (verified.result === "needs_review") {
        toast.warning("Payment received, but it needs a manual check.", {
          description: verified.message,
        });
      } else {
        toast.success(verified.message);
      }
    } catch (error) {
      const message =
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "Something went wrong.";
      if (error instanceof CheckoutDismissed) {
        toast.info("Payment window closed.", {
          description:
            "If you approved the payment in your UPI app, it will show here in a minute.",
        });
      } else if (approvedInRazorpay) {
        // Razorpay took the payment; only our confirmation failed.
        toast.warning("Payment received. We're still confirming it.", {
          description: "Please don't pay again. This page updates shortly.",
        });
        RECHECK_AFTER_MS.forEach((delay) =>
          setTimeout(confirmUnconfirmed, delay),
        );
      } else {
        toast.error("Couldn't start the payment.", { description: message });
      }
    } finally {
      if (!leaving) {
        refresh();
        paying.current = false;
        setBusy(null);
      }
    }
  };

  /** Turn off auto-renew; a change waiting to start is dropped too. */
  const stopRenewal = async () => {
    setBusy("cancel");
    try {
      const message = await dispatch(cancelAutoRenew()).unwrap();
      toast.success(message);
      refresh();
    } catch (error) {
      toast.error("Nothing was changed.", {
        description: typeof error === "string" ? error : undefined,
      });
    } finally {
      setBusy(null);
      setConfirm(false);
    }
  };

  /**
   * Keep the current plan instead of the scheduled change: buy it again to
   * start when the paid period ends (the backend schedules it), which drops
   * the change once approved.
   */
  const keepCurrentPlan = () => {
    const keepCycle = currentCycle as Cycle | null;
    const choice = keepCycle ? currentPlan?.choices?.[keepCycle] : null;
    if (!currentPlan || !keepCycle || !choice) return;
    setTarget({
      plan: currentPlan,
      cycle: keepCycle,
      choice,
      keep: overview?.scheduled_change?.plan.name,
    });
  };

  const scheduled = overview?.scheduled_change;
  const autoRenew = overview?.auto_renew;
  const currentName = onPaidPlan ? (credits?.plan?.name ?? null) : null;

  return (
    <div className="flex flex-col gap-6 p-4">
      <PageHeading
        title={title}
        description={description}
        action={
          FetchBillingOverviewState.FetchBillingOverviewIsLoading && (
            <Spinner className="size-4" />
          )
        }
      />

      <div className="grid gap-4 desktop:grid-cols-3">
        <CurrentPlanCard
          credits={credits}
          overview={overview}
          busy={busy !== null}
          teamUsed={overview?.usage?.team_members}
          teamLimit={overview?.usage?.team_limit ?? null}
          onChangePlan={() =>
            document
              .getElementById("plans")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          onTurnOff={() => setConfirm(true)}
          onKeepPlan={keepCurrentPlan}
        />
        <CreditsCard
          credits={credits}
          canBuy={enabled}
          onBuyCredits={() => setPacksOpen(true)}
        />
      </div>

      <PlanGrid
        plans={plans}
        isLoading={FetchBillingPlansState.FetchBillingPlansIsLoading}
        cycle={cycle}
        onCycleChange={setCycle}
        currentCycle={currentCycle}
        disabled={!enabled || busy !== null}
        onChoose={(plan, choice) => setTarget({ plan, cycle, choice })}
      />

      <ChangePlanDialog
        target={target}
        currentPlanName={currentName}
        currentCycle={currentCycle}
        busy={busy !== null}
        onShopify={onShopify}
        onClose={() => setTarget(null)}
        onConfirm={({ plan, cycle: targetCycle }) =>
          pay(
            { purpose: `${targetCycle}_plan`, plan: plan.id },
            `${targetCycle}_plan-${plan.id}`,
          )
        }
      />

      <BuyCreditsDialog
        open={packsOpen}
        onOpenChange={setPacksOpen}
        currency={topUpCurrency}
        isBuying={busy === "top_up"}
        canBuy={onPaidPlan}
        onShopify={onShopify}
        onBuy={(amount) => pay({ purpose: "top_up", amount }, "top_up")}
      />

      {/* Turn off auto-renew (a scheduled change is dropped too). */}
      <AlertDialog
        open={confirm}
        onOpenChange={(open) => !open && busy !== "cancel" && setConfirm(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel your plan?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Your ${autoRenew?.plan.name ?? credits?.plan?.name ?? "current"} plan will be cancelled. You keep it until ${
                overview?.paid_until
                  ? formatDate(overview.paid_until)
                  : "the end of this period"
              }, then it won't renew. There is no refund for the current period.${
                scheduled?.can_cancel
                  ? ` The scheduled change to ${scheduled.plan.name} is cancelled too.`
                  : ""
              }`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy === "cancel"}>
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy === "cancel"}
              onClick={(event) => {
                event.preventDefault();
                stopRenewal();
              }}
            >
              {busy === "cancel" && <Spinner className="size-4" />}
              Cancel plan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
