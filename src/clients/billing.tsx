"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import {
  formatDate,
  type Cycle,
} from "@/components/custom/billing/billing-format";
import BuyCreditsDialog from "@/components/custom/billing/buy-credits-dialog";
import CancelPlanDialog from "@/components/custom/billing/cancel-plan-dialog";
import {
  CreditsCard,
  CurrentPlanCard,
} from "@/components/custom/billing/current-plan-card";
import PlanGrid from "@/components/custom/billing/plan-grid";
import { PageHeading } from "@/components/custom/page-heading";
import { Spinner } from "@/components/ui/spinner";
import { useOnReturn } from "@/hooks/use-on-return";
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
  requestPlanContact,
  verifyBillingPayment,
  type BillingPlan,
  type CancelReason,
  type CheckoutRequest,
  type CheckoutResult,
} from "@/redux/api-slice/billing-slice";
import ContactSuccessDialog from "@/components/custom/billing/contact-success-dialog";
import { GetStores } from "@/redux/api-slice/stores-slice";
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
 *
 * With `onboarding`, it is the "Choose Your Plan" onboarding step (SA-608):
 * only the plans, and once a plan is approved (the free trial starts) the
 * session is refreshed so onboarding moves on.
 */
export default function Billing({
  title,
  description,
  onboarding = false,
}: {
  title: string;
  description: string;
  onboarding?: boolean;
}) {
  const dispatch = useAppDispatch();
  const { update } = useSession();
  const credits = useAppSelector(
    (state) =>
      state.GetAIUsageReducer.FetchCreditStatusState.FetchCreditStatusData,
  );
  const {
    FetchBillingPlansState,
    FetchTopUpPacksState,
    FetchBillingOverviewState,
    RequestPlanContactState,
  } = useAppSelector((state) => state.GetBillingReducer);
  const contacting = RequestPlanContactState.RequestPlanContactIsLoading;
  const plans = FetchBillingPlansState.FetchBillingPlansData;
  const packs = FetchTopUpPacksState.FetchTopUpPacksData;
  const overview = FetchBillingOverviewState.FetchBillingOverviewData;

  // The owner's pick; until then the Yearly tab.
  const [pickedCycle, setCycle] = useState<Cycle | null>(null);
  const [packsOpen, setPacksOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  // Which payment is waiting, e.g. "top_up-3", so only its button spins.
  const [busy, setBusy] = useState<string | null>(null);
  // Set before the first await: a fast double click can't start two payments.
  const paying = useRef(false);
  // Contact requests already sent this visit ("planId-cycle"): a repeat click
  // shows the toast instead of the success modal.
  const contacted = useRef(new Set<string>());

  // Plan and credits belong to the picked store; reloaded when it changes.
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  // A deactivated store's chat is off for that reason, not its balance.
  const deactivated = useAppSelector((state) =>
    state.GetStoresReducer.GetStoresState.GetStoresListData.some(
      (item) => item.code === storeCode && item.is_active === false,
    ),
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

  // Back on this tab (a plan approved, or the app uninstalled, in Shopify):
  // the billing again.
  useOnReturn(refresh);

  // Onboarding: the store connected a moment ago may not be in the store
  // list yet; loading it lets the store switcher pick it.
  useEffect(() => {
    if (onboarding && !storeCode) dispatch(GetStores({}));
  }, [dispatch, onboarding, storeCode]);

  /** A plan was approved: in onboarding, the session moves to the next step. */
  const planApproved = useCallback(() => {
    if (onboarding) update();
  }, [onboarding, update]);

  // Onboarding: the plan may have been approved elsewhere (a webhook, another
  // tab), so a store that already has a plan moves on too (once).
  const hasPlan = Boolean(credits?.plan);
  const movedOn = useRef(false);
  useEffect(() => {
    if (!hasPlan || movedOn.current) return;
    movedOn.current = true;
    planApproved();
  }, [hasPlan, planApproved]);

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
          planApproved();
        } else if (result === "trial" && starts_on) {
          toast.success("Your free trial is on.", {
            description: `${name} starts on ${formatDate(starts_on)}. Shopify bills nothing before then.`,
          });
          planApproved();
        } else if (result === "scheduled" && starts_on) {
          toast.success("Approved on Shopify.", {
            description: `${name} starts on ${formatDate(starts_on)}. Until then you keep your current plan.`,
          });
        } else if (result === "pending") {
          // Shopify confirms an approval a few seconds late: the page
          // checks again by itself, with no message.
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
  }, [dispatch, refresh, planApproved]);

  const currentCycle =
    credits?.plan && !credits.is_free ? credits.billing_cycle : null;
  // Yearly is shown first (user, 2026-12-10); the owner can switch tabs.
  const cycle: Cycle = pickedCycle ?? "yearly";

  // A deactivated store (app uninstalled) is read only: the banner above
  // says how to activate it, so its plan can't be changed meanwhile.
  const enabled = Boolean(overview?.payments_enabled) && !deactivated;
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
          refresh();
          return;
        }
        // Keep the spinner on while the browser moves to Shopify.
        leaving = true;
        window.location.assign(options.confirmation_url);
        return;
      }
      // Close our dialog so Razorpay's window is in front.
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
        if (verified.result === "paid" || verified.result === "trial") {
          planApproved();
        }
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

  /**
   * Cancel the plan with the owner's reason (auto-renew off; a change
   * waiting to start is dropped too). Resolves to the day it ends; the page
   * reloads once the dialog closes, so its last step stays on screen.
   */
  const cancelPlan = async (reason: CancelReason, note: string) => {
    setBusy("cancel");
    try {
      return await dispatch(cancelAutoRenew({ reason, note })).unwrap();
    } finally {
      setBusy(null);
    }
  };

  /**
   * Buy a plan at once, with no popup of ours: Shopify's approval page or
   * Razorpay's Checkout shows the price, and when it starts is the backend's
   * rule (a higher plan today, a smaller one when the paid period ends).
   */
  const choosePlan = (plan: BillingPlan, planCycle: Cycle) =>
    pay(
      { purpose: `${planCycle}_plan`, plan: plan.id },
      `${planCycle}_plan-${plan.id}`,
    );
  /**
   * "Contact Us" on a custom-priced plan: the backend saves the request and
   * emails the StoreSignal team. The first success opens the modal; a repeat
   * shows a toast.
   */
  const handleContact = async (plan: BillingPlan, targetCycle: Cycle) => {
    const key = `${plan.id}-${targetCycle}`;
    try {
      const message = await dispatch(
        requestPlanContact({ plan: plan.id, billing_cycle: targetCycle }),
      ).unwrap();
      if (contacted.current.has(key)) {
        toast.success(message);
      } else {
        contacted.current.add(key);
        setContactMessage(message);
      }
    } catch (error) {
      toast.error("Couldn't send your request.", {
        description: typeof error === "string" ? error : undefined,
      });
    }
  };

  /**
   * Keep the current plan instead of the scheduled change: buy it again to
   * start when the paid period ends (the backend schedules it), which drops
   * the change once approved.
   */
  const keepCurrentPlan = () => {
    const keepCycle = currentCycle as Cycle | null;
    if (!currentPlan || !keepCycle || !currentPlan.choices?.[keepCycle]) return;
    choosePlan(currentPlan, keepCycle);
  };

  /** Activate Now: the trial's own plan, started and charged today. */
  const trialCycle = (
    credits?.is_trial ? credits.billing_cycle : null
  ) as Cycle | null;
  const trialChoice = trialCycle ? currentPlan?.choices?.[trialCycle] : null;
  const activateNow =
    currentPlan && trialCycle && trialChoice?.action === "activate"
      ? () => choosePlan(currentPlan, trialCycle)
      : undefined;
  /** Keep the trial's own plan from the trial's end, once nothing follows it. */
  const keepTrialPlan =
    currentPlan && trialCycle && trialChoice?.action === "activate"
      ? () =>
          pay(
            {
              purpose: `${trialCycle}_plan`,
              plan: currentPlan.id,
              keep: true,
            },
            "keep-trial",
          )
      : undefined;

  const scheduled = overview?.scheduled_change;
  const autoRenew = overview?.auto_renew;
  // The plan in force can be bought again to go on (it stops renewing, or
  // its renewal failed): "Keep <plan>" on the plan card does it.
  const canKeep =
    Boolean(currentCycle) &&
    currentPlan?.choices?.[currentCycle as Cycle]?.action === "renew";

  return (
    <div className="flex flex-col gap-6 p-4">
      {/* Onboarding already names the step: the plans say the rest. */}
      {!onboarding && (
        <PageHeading
          title={title}
          description={description}
          action={
            FetchBillingOverviewState.FetchBillingOverviewIsLoading && (
              <Spinner className="size-4" />
            )
          }
        />
      )}

      {/* Onboarding shows only the plans: there is no plan to show yet. */}
      {!onboarding && (
        <div className="grid gap-4 desktop:grid-cols-3">
          <CurrentPlanCard
            credits={credits}
            overview={overview}
            busy={busy !== null}
            deactivated={deactivated}
            onTurnOff={() => setConfirm(true)}
            canKeep={canKeep}
            onKeepPlan={keepCurrentPlan}
            onActivate={activateNow}
            onKeepTrial={keepTrialPlan}
          />
          <CreditsCard
            credits={credits}
            canBuy={enabled}
            onBuyCredits={() => setPacksOpen(true)}
          />
        </div>
      )}

      <PlanGrid
        description={
          onboarding
            ? // No trial left (a reinstall, or a company that had it): the
              // onboarding line about the free trial would be wrong.
              plans.some((plan) => plan.choices?.[cycle]?.free_trial)
              ? description
              : "Pick the plan that fits your store."
            : credits?.is_trial
              ? "A plan you pick now starts when your free trial ends."
              : undefined
        }
        plans={plans}
        isLoading={FetchBillingPlansState.FetchBillingPlansIsLoading}
        cycle={cycle}
        onCycleChange={setCycle}
        onboarding={onboarding}
        disabled={!enabled || busy !== null}
        busy={busy}
        onChoose={(plan) => choosePlan(plan, cycle)}
        onContact={handleContact}
        contacting={contacting}
      />
      <ContactSuccessDialog
        message={contactMessage}
        onClose={() => setContactMessage(null)}
      />

      <BuyCreditsDialog
        open={packsOpen}
        onOpenChange={setPacksOpen}
        currency={topUpCurrency}
        limits={overview?.top_up}
        isBuying={busy === "top_up"}
        canBuy={onPaidPlan}
        onTrial={Boolean(credits?.is_trial)}
        onShopify={onShopify}
        onBuy={(amount) => pay({ purpose: "top_up", amount }, "top_up")}
      />

      {/* Cancel the plan: what stops, why, a last check, then goodbye. */}
      <CancelPlanDialog
        open={confirm}
        planName={autoRenew?.plan.name ?? credits?.plan?.name ?? "Current"}
        cancel={overview?.cancel ?? null}
        scheduledName={scheduled?.can_cancel ? scheduled.plan.name : undefined}
        onTrial={Boolean(credits?.is_trial)}
        onClose={() => {
          setConfirm(false);
          refresh();
        }}
        onCancel={cancelPlan}
      />
    </div>
  );
}
