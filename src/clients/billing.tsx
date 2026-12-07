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
} from "@/redux/api-slice/billing-slice";
import { FetchStaff } from "@/redux/api-slice/tenancy-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

// Re-read billing this long after an unconfirmed payment (ms), so a webhook
// that lands a little later still shows up without a reload.
const RECHECK_AFTER_MS = [4000, 12000];
// Shopify sends the owner back to this page with this query flag.
const SHOPIFY_RETURN_PARAM = "shopify_return";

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
  const staff = useAppSelector((state) => state.GetTenancyReducer.staff);

  // The owner's pick; until then the view follows the cycle they pay on.
  const [pickedCycle, setCycle] = useState<Cycle | null>(null);
  const [target, setTarget] = useState<PlanTarget | null>(null);
  const [packsOpen, setPacksOpen] = useState(false);
  const [confirm, setConfirm] = useState<"turn_off" | "cancel_change" | null>(
    null,
  );
  // Which payment is waiting, e.g. "top_up-3", so only its button spins.
  const [busy, setBusy] = useState<string | null>(null);
  // Set before the first await: a fast double click can't start two payments.
  const paying = useRef(false);

  const refresh = useCallback(() => {
    dispatch(fetchBillingOverview());
    dispatch(fetchBillingPlans());
    // Credits belong to the company, so this doesn't wait for a store to be
    // picked (on phones the store picker only loads with the menu).
    dispatch(fetchCreditStatus({ storeCode: "" }));
  }, [dispatch]);

  useEffect(() => {
    refresh();
    dispatch(fetchTopUpPacks());
    // Staff count drives the "Team members" fact on the plan card.
    dispatch(FetchStaff());
  }, [dispatch, refresh]);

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
      .then(({ result, name }) => {
        if (result === "paid") {
          toast.success("Approved on Shopify.", {
            description: `${name} is active now.`,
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
      const verified = await dispatch(verifyBillingPayment(result)).unwrap();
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
        RECHECK_AFTER_MS.forEach((delay) => setTimeout(refresh, delay));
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

  /** Turn off auto-renew, or drop the change waiting to start. */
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
      setConfirm(null);
    }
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
          teamUsed={staff.length + 1}
          teamLimit={currentPlan?.helpdesk_user_limit ?? null}
          onChangePlan={() =>
            document
              .getElementById("plans")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          onTurnOff={() => setConfirm("turn_off")}
          onCancelChange={() => setConfirm("cancel_change")}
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

      {/* Turn off auto-renew, or cancel a scheduled change. */}
      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && busy !== "cancel" && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "cancel_change" && scheduled
                ? `Cancel the change to ${scheduled.plan.name}?`
                : "Cancel your plan?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "cancel_change" && scheduled
                ? `${scheduled.plan.name} won't start on ${formatDate(scheduled.starts_on)}. Your ${credits?.plan?.name ?? "current"} plan still ends on ${overview?.paid_until ? formatDate(overview.paid_until) : "the end of this period"} and does not renew. To keep it after that, renew it from the plans below.`
                : `Your ${autoRenew?.plan.name ?? "plan"} plan will be cancelled. You keep it until ${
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
              {confirm === "cancel_change" ? "Cancel change" : "Cancel plan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
