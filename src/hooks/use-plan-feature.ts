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
