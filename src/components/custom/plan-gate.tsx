"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { IconArrowLeft, IconCrown, IconSparkles } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePlanFeature, useStorePlan } from "@/hooks/use-plan-feature";
import type { PlanFeature } from "@/lib/tenant-types";
import { cn } from "@/lib/utils";

/** How each plan feature is named on the "upgrade required" page (same as Django's `PlanFeature` labels). */
export const PLAN_FEATURE_LABELS: Record<PlanFeature, string> = {
  ai_support_agent: "AI Support Agent",
  workflow_customisation: "Workflow Customisation",
  knowledge_testing: "Knowledge Base Testing",
  live_chat: "Live Chat",
  ai_copilot: "AI Copilot",
  sla_policies: "SLA Policies",
  staff_roles: "Staff Roles",
  email_channel: "Email Channel",
  social_ai: "Social AI",
  whatsapp: "WhatsApp Messaging",
  pdp_questions: "PDP Questions",
};

/**
 * Shows its page only when the selected store's plan includes `feature`; otherwise
 * the "upgrade required" page. Django refuses the page's calls anyway; this
 * avoids a screen whose every call fails. `footer` goes under the upgrade
 * page's plan pill.
 */
export function PlanGate({
  feature,
  footer,
  children,
}: {
  feature: PlanFeature;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const included = usePlanFeature(feature);
  if (included) return <>{children}</>;
  return <UpgradeRequired feature={feature} footer={footer} />;
}

/**
 * The page for a feature the selected store's plan doesn't include (same design as
 * Access denied and Page not found): names the feature and the smallest plan
 * that has it, links to the plans, and shows the plan in force. Nothing is
 * deleted; the data waits for an upgrade.
 *
 * `compact` fits it inside a side panel or tab: smaller, and no Go Back
 * button since the page around it stays. `footer` goes under the plan pill,
 * e.g. what is still connected and can be disconnected. `storeCode` names
 * another store than the selected one.
 */
export function UpgradeRequired({
  feature,
  compact = false,
  footer,
  storeCode,
}: {
  feature: PlanFeature;
  compact?: boolean;
  footer?: React.ReactNode;
  storeCode?: string;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const planName = useStorePlan(storeCode)?.plan_name ?? null;
  const upgradeTo = session?.user?.plan_upgrades?.[feature] ?? null;
  const label = PLAN_FEATURE_LABELS[feature];
  const Heading = compact ? "h2" : "h1";

  // A page opened in a new tab has nothing to go back to.
  const goBack = () =>
    window.history.length > 1 ? router.back() : router.push("/");

  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center px-4",
        compact
          ? "justify-center py-10"
          : "justify-start pt-6 pb-12 sm:min-h-[70vh] sm:justify-center sm:pt-12",
      )}
    >
      <div
        className={cn(
          "flex w-full max-w-[560px] flex-col items-center text-center",
          compact ? "gap-5" : "gap-7",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-center rounded-full bg-primary/5",
            compact ? "size-20" : "size-24 sm:size-30",
          )}
        >
          <div
            className={cn(
              "flex items-center justify-center rounded-full bg-primary/10",
              compact ? "size-13" : "size-16 sm:size-22",
            )}
          >
            <IconSparkles
              className={cn(
                "text-primary",
                compact ? "size-6" : "size-6 sm:size-8",
              )}
              aria-hidden
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <p className="text-xs leading-4 font-semibold tracking-[0.6px] text-primary uppercase">
            Upgrade Required
          </p>
          <Heading
            className={cn(
              "font-semibold tracking-[-0.5px] text-foreground",
              compact
                ? "text-lg leading-7"
                : "text-[22px] leading-[30px] sm:text-3xl sm:leading-[38px]",
            )}
          >
            {upgradeTo
              ? `Upgrade to ${upgradeTo} to use this`
              : "Your plan doesn't include this"}
          </Heading>
          <p
            className={cn(
              "text-sm leading-[22px] text-muted-foreground",
              !compact && "sm:text-[15px]",
            )}
          >
            <span className="font-semibold text-foreground">{label}</span>{" "}
            {planName ? (
              <>
                isn&apos;t part of your{" "}
                <span className="font-semibold text-foreground">
                  {planName}
                </span>{" "}
                plan
              </>
            ) : (
              <>needs an active plan</>
            )}
            {upgradeTo ? ` and comes with ${upgradeTo} and above` : ""}. Nothing
            is deleted: everything is here when you upgrade.
          </p>
        </div>

        {/* Stacked full width on a phone, side by side from tablet up. */}
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button asChild className="w-full sm:w-auto">
            <Link href="/settings/billing">
              <IconCrown data-icon="inline-start" />
              See Plans
            </Link>
          </Button>
          {compact ? null : (
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={goBack}
            >
              <IconArrowLeft data-icon="inline-start" />
              Go Back
            </Button>
          )}
        </div>

        <div className="flex max-w-full items-center gap-2 rounded-full border bg-background py-1.5 pr-2 pl-3 text-xs text-muted-foreground">
          <IconCrown className="size-3.5 shrink-0" aria-hidden />
          <span>Your plan</span>
          <Badge variant="secondary" className="shrink-0">
            {planName ?? "No active plan"}
          </Badge>
        </div>

        {footer}
      </div>
    </div>
  );
}
