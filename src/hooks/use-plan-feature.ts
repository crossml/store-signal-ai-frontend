"use client";

import { useSession } from "next-auth/react";

import type { PlanFeature, StorePlan } from "@/lib/tenant-types";
import { useAppSelector } from "@/redux/hooks";

/**
 * A store's plan, as Django sent it on the session: `storeCode`'s when
 * given (e.g. a row on Settings → Stores), else the selected store's.
 */
export function useStorePlan(storeCode?: string): StorePlan | undefined {
  const { data: session } = useSession();
  const selectedStore = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  return session?.user?.store_plans?.[storeCode || selectedStore];
}

/**
 * Whether the selected store is paused: Django sent it with no plan in
 * force (trial or plan ended, or its unpaid renewal ran out of grace days).
 * Unknown (no store picked yet, an older session) counts as not paused.
 */
export function useStorePaused(): boolean {
  const plan = useStorePlan();
  return plan !== undefined && plan.plan_name === null;
}

/**
 * Whether the selected store's plan includes `feature`. Unknown (an older
 * session, no store picked yet, or still loading) counts as included: this
 * only hides what Django would refuse anyway.
 */
export function usePlanFeature(feature: PlanFeature): boolean {
  const plan = useStorePlan();
  return plan?.plan_features?.[feature] ?? true;
}

/**
 * Whether roles other than Manager may be given to someone opening these
 * stores: a role applies in every store they open, so each store's plan
 * must have staff roles (Django checks the same). Unknown counts as included.
 */
export function staffRolesAllowed(
  storePlans: Record<string, StorePlan> | undefined,
  access: { all_stores: boolean; stores: string[] },
): boolean {
  const plans = storePlans ?? {};
  const codes = access.all_stores ? Object.keys(plans) : access.stores;
  return codes.every((code) => plans[code]?.plan_features?.staff_roles ?? true);
}
