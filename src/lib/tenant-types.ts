/**
 * Shared tenancy/identity types mirroring the Django login/verify payload
 * (account/serializers.py, tenancy/services.user_context). Kept in one place so
 * the NextAuth session, the route wrapper, and the access resolver agree.
 */

/** A store the user may open. Their role applies in each of these stores. */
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
  | "staff_roles"
  | "email_channel"
  | "social_ai"
  | "whatsapp"
  | "pdp_questions";

/** What the company's plan includes, as Django sent it (Django enforces it). */
export type PlanFeatureMap = Partial<Record<PlanFeature, boolean>>;

/** For each feature, the smallest plan that has it (null: none on sale). */
export type PlanUpgradeMap = Partial<Record<PlanFeature, string | null>>;

/**
 * One store's plan: its name (null with no plan: the store is paused) and
 * what it includes. `locks_on` is the day a store whose renewal is unpaid
 * pauses (it works as usual until then); null when nothing is unpaid.
 */
export type StorePlan = {
  plan_name: string | null;
  locks_on?: string | null;
  plan_features: PlanFeatureMap;
};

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
  /** Each store's own plan, by store code (see usePlanFeature). */
  store_plans: Record<string, StorePlan>;
  /** The plan to upgrade to for each feature (the upgrade page names it). */
  plan_upgrades: PlanUpgradeMap;
  /** The user's id; an agent sends it to take a ticket for themselves. */
  user_id: number | null;
  /** Staff roles this user may give on the team page (empty: none). */
  managed_roles: StaffRole[];
  /** Support agent: sees only their own chats and tickets plus the queue. */
  queue_only: boolean;
  /** Opens every store, also ones added later (may give "All stores"). */
  all_stores: boolean;
  /** The stores the user may open (every store for the owner). */
  accessible_stores: AccessibleStore[];
  /** Present when the profile endpoint reports onboarding (login always does). */
  onboarding_pending?: boolean;
  onboarding_step?: string | null;
};
