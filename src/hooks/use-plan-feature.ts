"use client";

import { useSession } from "next-auth/react";

import type { PlanFeature, StorePlan } from "@/lib/tenant-types";
import { useAppSelector } from "@/redux/hooks";

/** The selected store's plan, as Django sent it on the session. */
export function useStorePlan(): StorePlan | undefined {
  const { data: session } = useSession();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  return session?.user?.store_plans?.[storeCode];
}

/**
 * Whether the selected store's plan includes `feature` (with `anyStore`, any
 * of the user's stores, for company-wide settings such as staff roles).
 * Unknown (an older session, no store picked yet, or still loading) counts
 * as included: this only hides what Django would refuse anyway.
 */
export function usePlanFeature(
  feature: PlanFeature,
  anyStore = false,
): boolean {
  const { data: session } = useSession();
  const plan = useStorePlan();
  if (anyStore) {
    const plans = Object.values(session?.user?.store_plans ?? {});
    if (plans.length === 0) return true;
    return plans.some((storePlan) => storePlan.plan_features?.[feature]);
  }
  return plan?.plan_features?.[feature] ?? true;
}
