"use client";

import { useSession } from "next-auth/react";

import type { PlanFeature } from "@/lib/tenant-types";

/**
 * Whether the company's plan includes `feature`, as Django sent it on the
 * session. Unknown (an older session, or still loading) counts as included:
 * this only hides what Django would refuse anyway.
 */
export function usePlanFeature(feature: PlanFeature): boolean {
  const { data: session } = useSession();
  return session?.user?.plan_features?.[feature] ?? true;
}
