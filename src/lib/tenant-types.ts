/**
 * Shared tenancy/identity types mirroring the Django login/verify payload
 * (account/serializers.py, tenancy/services.user_context). Kept in one place so
 * the NextAuth session, the route wrapper, and the access resolver agree.
 */

/** A store in the user's company. A role applies to every store. */
export type AccessibleStore = { code: string };

/**
 * Staff roles (Django `CompanyMembership.Role`); the store owner is `admin`,
 * `manager` is the store manager.
 */
export type StaffRole = "admin" | "manager" | "agent" | "content_manager";

/** Permission keys (Django `tenancy.roles.ROLE_PERMISSIONS`). */
export type Permission =
  | "conversations"
  | "copilot"
  | "knowledge"
  | "catalog_search"
  | "team_metrics"
  | "ticket_tags"
  | "reassignment"
  | "setup"
  | "marketing"
  | "open";

/**
 * What the user may do, as Django computed it from their role. A permission
 * the role cannot even read is absent.
 */
export type PermissionMap = Partial<Record<Permission, "read" | "write">>;

/** A part of the product only some plans include (billing.constants.PlanFeature). */
export type PlanFeature =
  | "ai_support_agent"
  | "workflow_customisation"
  | "knowledge_testing"
  | "live_chat"
  | "ai_copilot"
  | "sla_policies"
  | "staff_roles";

/** What the company's plan includes, as Django sent it (Django enforces it). */
export type PlanFeatureMap = Partial<Record<PlanFeature, boolean>>;

/** For each feature, the smallest plan that has it (null: none on sale). */
export type PlanUpgradeMap = Partial<Record<PlanFeature, string | null>>;

/** The identity bundle the dashboard carries for tenant routing + access. */
export type Identity = {
  /** Tenant schema (= company code); null for the platform superuser. */
  company_code: string | null;
  /** Company admin → may do everything. */
  is_staff: boolean;
  /** The user's role; null when they have no active membership. */
  role: StaffRole | null;
  /** What the role allows (see `can` in access-rules). */
  permissions: PermissionMap;
  /** What the company's plan includes (see usePlanFeature). */
  plan_features: PlanFeatureMap;
  /** The plan in force; null with no plan (e.g. the trial ended). */
  plan_name: string | null;
  /** The plan to upgrade to for each feature (the upgrade page names it). */
  plan_upgrades: PlanUpgradeMap;
  /** The user's id; an agent sends it to take a ticket for themselves. */
  user_id: number | null;
  /** Staff roles this user may give on the team page (empty: none). */
  managed_roles: StaffRole[];
  /** Support agent: sees only their own chats and tickets plus the queue. */
  queue_only: boolean;
  /** Every store in the company. */
  accessible_stores: AccessibleStore[];
  /** Present when the profile endpoint reports onboarding (login always does). */
  onboarding_pending?: boolean;
  onboarding_step?: string | null;
};
