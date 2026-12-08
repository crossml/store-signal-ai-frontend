import {
  pgTable,
  unique,
  integer,
  varchar,
  index,
  foreignKey,
  bigint,
  timestamp,
  boolean,
  check,
  text,
  smallint,
  uuid,
  uniqueIndex,
  numeric,
  doublePrecision,
  jsonb,
  date,
  inet,
  time,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const djangoContentType = pgTable(
  "django_content_type",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "django_content_type_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    appLabel: varchar("app_label", { length: 100 }).notNull(),
    model: varchar({ length: 100 }).notNull(),
  },
  (table) => [
    unique("django_content_type_app_label_model_76bd3d3b_uniq").on(
      table.appLabel,
      table.model,
    ),
  ],
);

export const authPermission = pgTable(
  "auth_permission",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "auth_permission_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    contentTypeId: integer("content_type_id").notNull(),
    codename: varchar({ length: 100 }).notNull(),
  },
  (table) => [
    index("auth_permission_content_type_id_2f476e4b").using(
      "btree",
      table.contentTypeId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.contentTypeId],
      foreignColumns: [djangoContentType.id],
      name: "auth_permission_content_type_id_2f476e4b_fk_django_co",
    }),
    unique("auth_permission_content_type_id_codename_01ab375a_uniq").on(
      table.contentTypeId,
      table.codename,
    ),
  ],
);

export const authGroup = pgTable(
  "auth_group",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "auth_group_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    name: varchar({ length: 150 }).notNull(),
  },
  (table) => [
    index("auth_group_name_a6ea08ec_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("auth_group_name_key").on(table.name),
  ],
);

export const authGroupPermissions = pgTable(
  "auth_group_permissions",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "auth_group_permissions_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    groupId: integer("group_id").notNull(),
    permissionId: integer("permission_id").notNull(),
  },
  (table) => [
    index("auth_group_permissions_group_id_b120cbf9").using(
      "btree",
      table.groupId.asc().nullsLast().op("int4_ops"),
    ),
    index("auth_group_permissions_permission_id_84c5c92e").using(
      "btree",
      table.permissionId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.permissionId],
      foreignColumns: [authPermission.id],
      name: "auth_group_permissio_permission_id_84c5c92e_fk_auth_perm",
    }),
    foreignKey({
      columns: [table.groupId],
      foreignColumns: [authGroup.id],
      name: "auth_group_permissions_group_id_b120cbf9_fk_auth_group_id",
    }),
    unique("auth_group_permissions_group_id_permission_id_0cd325b0_uniq").on(
      table.groupId,
      table.permissionId,
    ),
  ],
);

export const authUser = pgTable(
  "auth_user",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "auth_user_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    password: varchar({ length: 128 }).notNull(),
    lastLogin: timestamp("last_login", { withTimezone: true, mode: "string" }),
    isSuperuser: boolean("is_superuser").notNull(),
    username: varchar({ length: 150 }).notNull(),
    firstName: varchar("first_name", { length: 150 }).notNull(),
    lastName: varchar("last_name", { length: 150 }).notNull(),
    email: varchar({ length: 254 }).notNull(),
    isStaff: boolean("is_staff").notNull(),
    isActive: boolean("is_active").notNull(),
    dateJoined: timestamp("date_joined", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    index("auth_user_username_6821ab7c_like").using(
      "btree",
      table.username.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("auth_user_username_key").on(table.username),
  ],
);

export const authUserGroups = pgTable(
  "auth_user_groups",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "auth_user_groups_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    userId: integer("user_id").notNull(),
    groupId: integer("group_id").notNull(),
  },
  (table) => [
    index("auth_user_groups_group_id_97559544").using(
      "btree",
      table.groupId.asc().nullsLast().op("int4_ops"),
    ),
    index("auth_user_groups_user_id_6a12ed8b").using(
      "btree",
      table.userId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.groupId],
      foreignColumns: [authGroup.id],
      name: "auth_user_groups_group_id_97559544_fk_auth_group_id",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "auth_user_groups_user_id_6a12ed8b_fk_auth_user_id",
    }),
    unique("auth_user_groups_user_id_group_id_94350c0c_uniq").on(
      table.userId,
      table.groupId,
    ),
  ],
);

export const authUserUserPermissions = pgTable(
  "auth_user_user_permissions",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "auth_user_user_permissions_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    userId: integer("user_id").notNull(),
    permissionId: integer("permission_id").notNull(),
  },
  (table) => [
    index("auth_user_user_permissions_permission_id_1fbb5f2c").using(
      "btree",
      table.permissionId.asc().nullsLast().op("int4_ops"),
    ),
    index("auth_user_user_permissions_user_id_a95ead1b").using(
      "btree",
      table.userId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.permissionId],
      foreignColumns: [authPermission.id],
      name: "auth_user_user_permi_permission_id_1fbb5f2c_fk_auth_perm",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "auth_user_user_permissions_user_id_a95ead1b_fk_auth_user_id",
    }),
    unique("auth_user_user_permissions_user_id_permission_id_14a6b632_uniq").on(
      table.userId,
      table.permissionId,
    ),
  ],
);

export const userAuthState = pgTable(
  "user_auth_state",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "user_auth_state_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    tokenVersion: integer("token_version").notNull(),
    resetLinkVersion: integer("reset_link_version").notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    userId: integer("user_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "user_auth_state_user_id_9adf108d_fk_auth_user_id",
    }),
    unique("user_auth_state_user_id_key").on(table.userId),
    check(
      "user_auth_state_reset_link_version_check",
      sql`reset_link_version >= 0`,
    ),
    check("user_auth_state_token_version_check", sql`token_version >= 0`),
  ],
);

export const revokedToken = pgTable(
  "revoked_token",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "revoked_token_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    jti: varchar({ length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    userId: integer("user_id").notNull(),
  },
  (table) => [
    index("revoked_token_expires_at_a7f23f4d").using(
      "btree",
      table.expiresAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("revoked_token_jti_85422f2f_like").using(
      "btree",
      table.jti.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("revoked_token_user_id_c552fc68").using(
      "btree",
      table.userId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "revoked_token_user_id_c552fc68_fk_auth_user_id",
    }),
    unique("revoked_token_jti_key").on(table.jti),
  ],
);

export const djangoAdminLog = pgTable(
  "django_admin_log",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "django_admin_log_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    actionTime: timestamp("action_time", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    objectId: text("object_id"),
    objectRepr: varchar("object_repr", { length: 200 }).notNull(),
    actionFlag: smallint("action_flag").notNull(),
    changeMessage: text("change_message").notNull(),
    contentTypeId: integer("content_type_id"),
    userId: integer("user_id").notNull(),
  },
  (table) => [
    index("django_admin_log_content_type_id_c4bce8eb").using(
      "btree",
      table.contentTypeId.asc().nullsLast().op("int4_ops"),
    ),
    index("django_admin_log_user_id_c564eba6").using(
      "btree",
      table.userId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.contentTypeId],
      foreignColumns: [djangoContentType.id],
      name: "django_admin_log_content_type_id_c4bce8eb_fk_django_co",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "django_admin_log_user_id_c564eba6_fk_auth_user_id",
    }),
    check("django_admin_log_action_flag_check", sql`action_flag >= 0`),
  ],
);

export const companyDomain = pgTable(
  "company_domain",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "company_domain_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    domain: varchar({ length: 253 }).notNull(),
    isPrimary: boolean("is_primary").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    tenantId: bigint("tenant_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("company_domain_domain_a41c83b2_like").using(
      "btree",
      table.domain.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("company_domain_is_primary_5a4983ec").using(
      "btree",
      table.isPrimary.asc().nullsLast().op("bool_ops"),
    ),
    index("company_domain_tenant_id_7b933fbc").using(
      "btree",
      table.tenantId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [company.id],
      name: "company_domain_tenant_id_7b933fbc_fk_company_id",
    }),
    unique("company_domain_domain_key").on(table.domain),
  ],
);

export const company = pgTable(
  "company",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "company_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    schemaName: varchar("schema_name", { length: 63 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    logo: varchar({ length: 255 }),
    email: varchar({ length: 254 }),
    phone: varchar({ length: 20 }),
    street: varchar({ length: 255 }),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    onboardingPending: boolean("onboarding_pending").notNull(),
    onboardingStep: varchar("onboarding_step", { length: 32 }).notNull(),
    countryId: integer("country_id"),
    stateId: integer("state_id"),
    cityId: integer("city_id"),
  },
  (table) => [
    index("company_city_id_bf231d2e").using(
      "btree",
      table.cityId.asc().nullsLast().op("int4_ops"),
    ),
    index("company_country_id_3fe7e9da").using(
      "btree",
      table.countryId.asc().nullsLast().op("int4_ops"),
    ),
    index("company_name_5abe57d9_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("company_schema_name_09f104c8_like").using(
      "btree",
      table.schemaName.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("company_state_id_b89c18c4").using(
      "btree",
      table.stateId.asc().nullsLast().op("int4_ops"),
    ),
    unique("company_schema_name_key").on(table.schemaName),
    unique("company_name_key").on(table.name),
  ],
);

export const companyMembership = pgTable(
  "company_membership",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "company_membership_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    userId: integer("user_id").notNull(),
    role: varchar({ length: 32 }).notNull(),
  },
  (table) => [
    index("company_membership_company_id_9840e603").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    index("company_membership_user_id_21a9cb1c").using(
      "btree",
      table.userId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "company_membership_company_id_9840e603_fk_company_id",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [authUser.id],
      name: "company_membership_user_id_21a9cb1c_fk_auth_user_id",
    }),
    unique("unique_user_company_membership").on(table.companyId, table.userId),
  ],
);

export const threadRegistry = pgTable(
  "thread_registry",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "thread_registry_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    threadId: uuid("thread_id").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("thread_registry_company_id_7576e8a9").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "thread_registry_company_id_7576e8a9_fk_company_id",
    }),
    unique("thread_registry_thread_id_key").on(table.threadId),
  ],
);

export const storeRegistry = pgTable(
  "store_registry",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_registry_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    code: varchar({ length: 255 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storePk: bigint("store_pk", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    baseUrl: varchar("base_url", { length: 200 }).notNull(),
  },
  (table) => [
    index("store_registry_code_63f1a96a_like").using(
      "btree",
      table.code.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("store_registry_company_id_8c6eaa64").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("unique_store_registry_base_url")
      .using("btree", table.baseUrl.asc().nullsLast().op("text_ops"))
      .where(sql`(NOT ((base_url)::text = ''::text))`),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "store_registry_company_id_8c6eaa64_fk_company_id",
    }),
    unique("store_registry_code_key").on(table.code),
    check("store_registry_store_pk_check", sql`store_pk >= 0`),
  ],
);

export const aiUsage = pgTable(
  "ai_usage",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ai_usage_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    feature: varchar({ length: 50 }).notNull(),
    isCustomerFacing: boolean("is_customer_facing").notNull(),
    status: varchar({ length: 20 }).notNull(),
    creditsCharged: smallint("credits_charged").notNull(),
    storeCode: varchar("store_code", { length: 100 }).notNull(),
    workflowId: varchar("workflow_id", { length: 100 }).notNull(),
    referenceType: varchar("reference_type", { length: 50 }).notNull(),
    referenceId: varchar("reference_id", { length: 64 }).notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    totalTokens: integer("total_tokens").notNull(),
    cachedInputTokens: integer("cached_input_tokens").notNull(),
    cacheWriteTokens: integer("cache_write_tokens").notNull(),
    reasoningTokens: integer("reasoning_tokens").notNull(),
    cost: numeric({ precision: 12, scale: 8 }).notNull(),
    latencyMs: doublePrecision("latency_ms").notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    performedById: integer("performed_by_id"),
  },
  (table) => [
    index("ai_usage_company_a9d196_idx").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("int8_ops"),
    ),
    index("ai_usage_company_id_f69f5479").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    index("ai_usage_feature_a01508_idx").using(
      "btree",
      table.feature.asc().nullsLast().op("text_ops"),
    ),
    index("ai_usage_performed_by_id_c8d0734d").using(
      "btree",
      table.performedById.asc().nullsLast().op("int4_ops"),
    ),
    index("ai_usage_referen_74deb0_idx").using(
      "btree",
      table.referenceType.asc().nullsLast().op("text_ops"),
      table.referenceId.asc().nullsLast().op("text_ops"),
    ),
    index("ai_usage_store_c_d83866_idx").using(
      "btree",
      table.storeCode.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "ai_usage_company_id_f69f5479_fk_company_id",
    }),
    foreignKey({
      columns: [table.performedById],
      foreignColumns: [authUser.id],
      name: "ai_usage_performed_by_id_c8d0734d_fk_auth_user_id",
    }),
    check("ai_usage_cache_write_tokens_check", sql`cache_write_tokens >= 0`),
    check("ai_usage_cached_input_tokens_check", sql`cached_input_tokens >= 0`),
    check("ai_usage_credits_charged_check", sql`credits_charged >= 0`),
    check("ai_usage_input_tokens_check", sql`input_tokens >= 0`),
    check("ai_usage_output_tokens_check", sql`output_tokens >= 0`),
    check("ai_usage_reasoning_tokens_check", sql`reasoning_tokens >= 0`),
    check("ai_usage_total_tokens_check", sql`total_tokens >= 0`),
  ],
);

export const aiAgentUsage = pgTable(
  "ai_agent_usage",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ai_agent_usage_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    agentId: varchar("agent_id", { length: 100 }).notNull(),
    model: varchar({ length: 255 }).notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    totalTokens: integer("total_tokens").notNull(),
    cachedInputTokens: integer("cached_input_tokens").notNull(),
    cacheWriteTokens: integer("cache_write_tokens").notNull(),
    reasoningTokens: integer("reasoning_tokens").notNull(),
    cost: numeric({ precision: 12, scale: 8 }).notNull(),
    latencyMs: doublePrecision("latency_ms").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    usageId: bigint("usage_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("ai_agent_us_agent_i_e44df3_idx").using(
      "btree",
      table.agentId.asc().nullsLast().op("text_ops"),
    ),
    index("ai_agent_us_model_713043_idx").using(
      "btree",
      table.model.asc().nullsLast().op("text_ops"),
    ),
    index("ai_agent_usage_usage_id_485f78da").using(
      "btree",
      table.usageId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.usageId],
      foreignColumns: [aiUsage.id],
      name: "ai_agent_usage_usage_id_485f78da_fk_ai_usage_id",
    }),
    check(
      "ai_agent_usage_cache_write_tokens_check",
      sql`cache_write_tokens >= 0`,
    ),
    check(
      "ai_agent_usage_cached_input_tokens_check",
      sql`cached_input_tokens >= 0`,
    ),
    check("ai_agent_usage_input_tokens_check", sql`input_tokens >= 0`),
    check("ai_agent_usage_output_tokens_check", sql`output_tokens >= 0`),
    check("ai_agent_usage_reasoning_tokens_check", sql`reasoning_tokens >= 0`),
    check("ai_agent_usage_total_tokens_check", sql`total_tokens >= 0`),
  ],
);

export const taggitTaggeditem = pgTable(
  "taggit_taggeditem",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "taggit_taggeditem_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    objectId: integer("object_id").notNull(),
    contentTypeId: integer("content_type_id").notNull(),
    tagId: integer("tag_id").notNull(),
  },
  (table) => [
    index("taggit_tagg_content_8fc721_idx").using(
      "btree",
      table.contentTypeId.asc().nullsLast().op("int4_ops"),
      table.objectId.asc().nullsLast().op("int4_ops"),
    ),
    index("taggit_taggeditem_content_type_id_9957a03c").using(
      "btree",
      table.contentTypeId.asc().nullsLast().op("int4_ops"),
    ),
    index("taggit_taggeditem_object_id_e2d7d1df").using(
      "btree",
      table.objectId.asc().nullsLast().op("int4_ops"),
    ),
    index("taggit_taggeditem_tag_id_f4f5b767").using(
      "btree",
      table.tagId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.contentTypeId],
      foreignColumns: [djangoContentType.id],
      name: "taggit_taggeditem_content_type_id_9957a03c_fk_django_co",
    }),
    foreignKey({
      columns: [table.tagId],
      foreignColumns: [taggitTag.id],
      name: "taggit_taggeditem_tag_id_f4f5b767_fk_taggit_tag_id",
    }),
    unique(
      "taggit_taggeditem_content_type_id_object_id_tag_id_4bb97a8e_uni",
    ).on(table.objectId, table.contentTypeId, table.tagId),
  ],
);

export const taggitTag = pgTable(
  "taggit_tag",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "taggit_tag_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    slug: varchar({ length: 100 }).notNull(),
  },
  (table) => [
    index("taggit_tag_name_58eb2ed9_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("taggit_tag_slug_6be58b2c_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("taggit_tag_name_key").on(table.name),
    unique("taggit_tag_slug_key").on(table.slug),
  ],
);

export const integrationCategory = pgTable("integration_category", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "integration_category_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  name: varchar({ length: 255 }).notNull(),
  description: text(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
});

export const integration = pgTable(
  "integration",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "integration_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    description: text(),
    logo: varchar({ length: 100 }),
    isActive: boolean("is_active").notNull(),
    stepsForCreds: text("steps_for_creds").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    categoryId: bigint("category_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("integration_category_id_7356fea4").using(
      "btree",
      table.categoryId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [integrationCategory.id],
      name: "integration_category_id_7356fea4_fk_integration_category_id",
    }),
  ],
);

export const integrationAttribute = pgTable(
  "integration_attribute",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "integration_attribute_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    code: varchar({ length: 255 }).notNull(),
    displayName: varchar("display_name", { length: 255 }).notNull(),
    type: varchar({ length: 50 }).notNull(),
    isRequired: boolean("is_required").notNull(),
    options: jsonb(),
    order: integer().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    integrationId: bigint("integration_id", { mode: "number" }).notNull(),
    placeholder: varchar({ length: 255 }),
  },
  (table) => [
    index("integration_attribute_integration_id_accbd512").using(
      "btree",
      table.integrationId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.integrationId],
      foreignColumns: [integration.id],
      name: "integration_attribute_integration_id_accbd512_fk_integration_id",
    }),
    unique("integration_attribute_integration_id_code_84a2ecb7_uniq").on(
      table.code,
      table.integrationId,
    ),
    check("integration_attribute_order_check", sql`"order" >= 0`),
  ],
);

export const neverSayRulesPreset = pgTable("never_say_rules_preset", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "never_say_rules_preset_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  doNotSayPhrases: jsonb("do_not_say_phrases").notNull(),
  forbiddenClaims: jsonb("forbidden_claims").notNull(),
  requiredLegalPhrases: jsonb("required_legal_phrases").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const tonePreset = pgTable(
  "tone_preset",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "tone_preset_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    description: varchar({ length: 255 }).notNull(),
    icon: varchar({ length: 100 }),
    warmth: smallint().notNull(),
    formality: smallint().notNull(),
    energy: smallint().notNull(),
    playfulness: smallint().notNull(),
    directness: smallint().notNull(),
    previewQuestion: varchar("preview_question", { length: 255 }).notNull(),
    previewMessage: varchar("preview_message", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    check("tone_preset_directness_check", sql`directness >= 0`),
    check("tone_preset_energy_check", sql`energy >= 0`),
    check("tone_preset_formality_check", sql`formality >= 0`),
    check("tone_preset_playfulness_check", sql`playfulness >= 0`),
    check("tone_preset_warmth_check", sql`warmth >= 0`),
  ],
);

export const vocabularyPreset = pgTable("vocabulary_preset", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "vocabulary_preset_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  preferredPhrases: jsonb("preferred_phrases").notNull(),
  bannedWords: jsonb("banned_words").notNull(),
  signaturePhrases: jsonb("signature_phrases").notNull(),
  wordReplacementPairs: jsonb("word_replacement_pairs").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const socialAccountRegistry = pgTable(
  "social_account_registry",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_account_registry_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    provider: varchar({ length: 50 }).notNull(),
    channelType: varchar("channel_type", { length: 50 }).notNull(),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    storeCode: varchar("store_code", { length: 255 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountPk: bigint("account_pk", { mode: "number" }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_registry_webhook_lookup").using(
      "btree",
      table.channelType.asc().nullsLast().op("bool_ops"),
      table.externalId.asc().nullsLast().op("text_ops"),
      table.isActive.asc().nullsLast().op("bool_ops"),
    ),
    index("social_account_registry_company_id_6e862e9a").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "social_account_registry_company_id_6e862e9a_fk_company_id",
    }),
    unique("uniq_registry_provider_channel_ext").on(
      table.provider,
      table.channelType,
      table.externalId,
    ),
    check("social_account_registry_account_pk_check", sql`account_pk >= 0`),
  ],
);

export const whatsappTemplateLibrary = pgTable(
  "whatsapp_template_library",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "whatsapp_template_library_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 512 }).notNull(),
    description: text().notNull(),
    category: varchar({ length: 50 }).notNull(),
    language: varchar({ length: 35 }).notNull(),
    parameterFormat: varchar("parameter_format", { length: 20 }).notNull(),
    headerFormat: varchar("header_format", { length: 20 }).notNull(),
    headerText: varchar("header_text", { length: 60 }).notNull(),
    headerTextExample: jsonb("header_text_example").notNull(),
    bodyText: text("body_text").notNull(),
    bodyTextExample: jsonb("body_text_example").notNull(),
    footerText: varchar("footer_text", { length: 60 }).notNull(),
    buttonType: varchar("button_type", { length: 20 }).notNull(),
    buttonText: varchar("button_text", { length: 25 }).notNull(),
    buttonUrl: varchar("button_url", { length: 2000 }).notNull(),
    buttonUrlExample: varchar("button_url_example", { length: 2000 }).notNull(),
    buttonPhoneNumber: varchar("button_phone_number", { length: 20 }).notNull(),
    buttonCouponCode: varchar("button_coupon_code", { length: 15 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    displayName: varchar("display_name", { length: 512 }).notNull(),
  },
  (table) => [
    index("idx_wa_library_active").using(
      "btree",
      table.isActive.asc().nullsLast().op("text_ops"),
      table.category.asc().nullsLast().op("text_ops"),
    ),
  ],
);

export const billingSubscription = pgTable(
  "billing_subscription",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "billing_subscription_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    status: varchar({ length: 20 }).notNull(),
    billingCycle: varchar("billing_cycle", { length: 10 }).notNull(),
    monthlyCredits: integer("monthly_credits").notNull(),
    price: numeric({ precision: 10, scale: 2 }).notNull(),
    currency: varchar({ length: 3 }).notNull(),
    isFree: boolean("is_free").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    isRecurring: boolean("is_recurring").notNull(),
    recurringDate: date("recurring_date"),
    recurringEndDate: date("recurring_end_date"),
    cancelledAt: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    planId: bigint("plan_id", { mode: "number" }).notNull(),
    creditAlertPercent: smallint("credit_alert_percent").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    vectorStorageLimit: bigint("vector_storage_limit", {
      mode: "number",
    }).notNull(),
  },
  (table) => [
    index("billing_sub_company_aa8708_idx").using(
      "btree",
      table.companyId.asc().nullsLast().op("date_ops"),
      table.startDate.asc().nullsLast().op("date_ops"),
    ),
    index("billing_sub_status_948046_idx").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("billing_subscription_company_id_252addf5").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    index("billing_subscription_plan_id_4e20d4ad").using(
      "btree",
      table.planId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "billing_subscription_company_id_252addf5_fk_company_id",
    }),
    foreignKey({
      columns: [table.planId],
      foreignColumns: [subscriptionPlan.id],
      name: "billing_subscription_plan_id_4e20d4ad_fk_subscription_plan_id",
    }),
    check(
      "billing_subscription_credit_alert_percent_check",
      sql`credit_alert_percent >= 0`,
    ),
    check(
      "billing_subscription_monthly_credits_check",
      sql`monthly_credits >= 0`,
    ),
    check(
      "billing_subscription_vector_storage_limit_check",
      sql`vector_storage_limit >= 0`,
    ),
  ],
);

export const billingTopUp = pgTable(
  "billing_top_up",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "billing_top_up_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    credits: integer().notNull(),
    price: numeric({ precision: 10, scale: 2 }).notNull(),
    currency: varchar({ length: 3 }).notNull(),
    reference: varchar({ length: 100 }).notNull(),
    purchasedAt: timestamp("purchased_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("billing_top_up_company_id_e337971d").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "billing_top_up_company_id_e337971d_fk_company_id",
    }),
    check("billing_top_up_credits_check", sql`credits >= 0`),
  ],
);

export const billingCreditTransaction = pgTable(
  "billing_credit_transaction",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "billing_credit_transaction_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    transactionType: varchar("transaction_type", { length: 20 }).notNull(),
    credits: integer().notNull(),
    description: varchar({ length: 255 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    usageId: bigint("usage_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    subscriptionId: bigint("subscription_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    topUpId: bigint("top_up_id", { mode: "number" }),
  },
  (table) => [
    index("billing_cre_company_f4f989_idx").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("int8_ops"),
    ),
    index("billing_cre_transac_24f076_idx").using(
      "btree",
      table.transactionType.asc().nullsLast().op("text_ops"),
    ),
    index("billing_credit_transaction_company_id_651f71e9").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    index("billing_credit_transaction_subscription_id_4715f0f6").using(
      "btree",
      table.subscriptionId.asc().nullsLast().op("int8_ops"),
    ),
    index("billing_credit_transaction_top_up_id_a7bb0e04").using(
      "btree",
      table.topUpId.asc().nullsLast().op("int8_ops"),
    ),
    index("billing_credit_transaction_usage_id_c481a920").using(
      "btree",
      table.usageId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.subscriptionId],
      foreignColumns: [billingSubscription.id],
      name: "billing_credit_trans_subscription_id_4715f0f6_fk_billing_s",
    }),
    foreignKey({
      columns: [table.topUpId],
      foreignColumns: [billingTopUp.id],
      name: "billing_credit_trans_top_up_id_a7bb0e04_fk_billing_t",
    }),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "billing_credit_transaction_company_id_651f71e9_fk_company_id",
    }),
    foreignKey({
      columns: [table.usageId],
      foreignColumns: [aiUsage.id],
      name: "billing_credit_transaction_usage_id_c481a920_fk_ai_usage_id",
    }),
  ],
);

export const subscriptionPlan = pgTable(
  "subscription_plan",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "subscription_plan_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    code: varchar({ length: 50 }).notNull(),
    description: varchar({ length: 255 }).notNull(),
    monthlyCredits: integer("monthly_credits").notNull(),
    monthlyPrice: numeric("monthly_price", {
      precision: 10,
      scale: 2,
    }).notNull(),
    yearlyPrice: numeric("yearly_price", { precision: 10, scale: 2 }),
    currency: varchar({ length: 3 }).notNull(),
    isFreePlan: boolean("is_free_plan").notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    vectorStorageLimit: bigint("vector_storage_limit", {
      mode: "number",
    }).notNull(),
  },
  (table) => [
    index("subscription_plan_code_f80cd818_like").using(
      "btree",
      table.code.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    uniqueIndex("unique_active_free_plan")
      .using("btree", table.isFreePlan.asc().nullsLast().op("bool_ops"))
      .where(sql`(is_active AND is_free_plan)`),
    unique("subscription_plan_code_key").on(table.code),
    check("subscription_plan_monthly_credits_check", sql`monthly_credits >= 0`),
    check(
      "subscription_plan_vector_storage_limit_check",
      sql`vector_storage_limit >= 0`,
    ),
  ],
);

export const coreAutoSendRule = pgTable(
  "core_auto_send_rule",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "core_auto_send_rule_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    templateName: varchar("template_name", { length: 512 }).notNull(),
    eventType: varchar("event_type", { length: 30 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    unique("uniq_auto_send_rule_name_event").on(
      table.templateName,
      table.eventType,
    ),
  ],
);

export const segmentsCategory = pgTable(
  "segments_category",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "segments_category_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    slug: varchar({ length: 255 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    index("segments_category_name_e3b6faf1_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("segments_category_slug_d9b5b3a7_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("segments_category_name_key").on(table.name),
    unique("segments_category_slug_key").on(table.slug),
  ],
);

export const policyDecision = pgTable(
  "policy_decision",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "policy_decision_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    workflow: varchar({ length: 100 }).notNull(),
    policy: varchar({ length: 50 }).notNull(),
    decisionId: varchar("decision_id", { length: 32 }).notNull(),
    version: integer(),
    effect: varchar({ length: 30 }).notNull(),
    rule: varchar({ length: 100 }).notNull(),
    reason: varchar({ length: 255 }).notNull(),
    facts: jsonb().notNull(),
    decision: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    index("policy_deci_thread__64ec9d_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.asc().nullsLast().op("uuid_ops"),
    ),
    index("policy_decision_decision_id_c58fec12_like").using(
      "btree",
      table.decisionId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("policy_decision_thread_id_fab820b8").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "policy_decision_thread_id_fab820b8_fk_chat_thread_id",
    }),
    unique("policy_decision_decision_id_key").on(table.decisionId),
    check("policy_decision_version_check", sql`version >= 0`),
  ],
);

export const citiesLightCity = pgTable(
  "cities_light_city",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "cities_light_city_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    nameAscii: varchar("name_ascii", { length: 200 }).notNull(),
    slug: varchar({ length: 50 }).notNull(),
    geonameId: integer("geoname_id"),
    alternateNames: text("alternate_names"),
    name: varchar({ length: 200 }).notNull(),
    displayName: varchar("display_name", { length: 200 }).notNull(),
    searchNames: text("search_names").notNull(),
    latitude: numeric({ precision: 8, scale: 5 }),
    longitude: numeric({ precision: 8, scale: 5 }),
    regionId: integer("region_id"),
    countryId: integer("country_id").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    population: bigint({ mode: "number" }),
    featureCode: varchar("feature_code", { length: 10 }),
    timezone: varchar({ length: 40 }),
    subregionId: integer("subregion_id"),
    translations: jsonb().notNull(),
  },
  (table) => [
    index("cities_light_city_country_id_cf310fd2").using(
      "btree",
      table.countryId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_city_feature_code_d43c9217").using(
      "btree",
      table.featureCode.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_city_feature_code_d43c9217_like").using(
      "btree",
      table.featureCode.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_city_name_4859e2a5").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_city_name_4859e2a5_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_city_name_ascii_1e56323b").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_city_name_ascii_1e56323b_like").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_city_population_d597eeb6").using(
      "btree",
      table.population.asc().nullsLast().op("int8_ops"),
    ),
    index("cities_light_city_region_id_f7ab977b").using(
      "btree",
      table.regionId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_city_slug_cb2251f8").using(
      "btree",
      table.slug.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_city_slug_cb2251f8_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_city_subregion_id_0926d2ad").using(
      "btree",
      table.subregionId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_city_timezone_0fb51b1e").using(
      "btree",
      table.timezone.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_city_timezone_0fb51b1e_like").using(
      "btree",
      table.timezone.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.countryId],
      foreignColumns: [citiesLightCountry.id],
      name: "cities_light_city_country_id_cf310fd2_fk_cities_li",
    }),
    foreignKey({
      columns: [table.regionId],
      foreignColumns: [citiesLightRegion.id],
      name: "cities_light_city_region_id_f7ab977b_fk_cities_light_region_id",
    }),
    foreignKey({
      columns: [table.subregionId],
      foreignColumns: [citiesLightSubregion.id],
      name: "cities_light_city_subregion_id_0926d2ad_fk_cities_li",
    }),
    unique("cities_light_city_region_id_subregion_id_slug_efb2e768_uniq").on(
      table.slug,
      table.regionId,
      table.subregionId,
    ),
    unique("cities_light_city_geoname_id_key").on(table.geonameId),
    unique("cities_light_city_region_id_subregion_id_name_cdfc77ea_uniq").on(
      table.name,
      table.regionId,
      table.subregionId,
    ),
  ],
);

export const citiesLightCountry = pgTable(
  "cities_light_country",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "cities_light_country_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    nameAscii: varchar("name_ascii", { length: 200 }).notNull(),
    slug: varchar({ length: 50 }).notNull(),
    geonameId: integer("geoname_id"),
    alternateNames: text("alternate_names"),
    name: varchar({ length: 200 }).notNull(),
    code2: varchar({ length: 2 }),
    code3: varchar({ length: 3 }),
    continent: varchar({ length: 2 }).notNull(),
    tld: varchar({ length: 5 }).notNull(),
    phone: varchar({ length: 20 }),
    translations: jsonb().notNull(),
  },
  (table) => [
    index("cities_light_country_code2_69c32e9a_like").using(
      "btree",
      table.code2.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_code3_89d251fa_like").using(
      "btree",
      table.code3.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_continent_e2c412a4").using(
      "btree",
      table.continent.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_country_continent_e2c412a4_like").using(
      "btree",
      table.continent.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_name_1d61d0d2").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_country_name_1d61d0d2_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_name_ascii_648cc5e3").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_country_name_ascii_648cc5e3_like").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_slug_3707a22c").using(
      "btree",
      table.slug.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_country_slug_3707a22c_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_country_tld_1fb2faaa").using(
      "btree",
      table.tld.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_country_tld_1fb2faaa_like").using(
      "btree",
      table.tld.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("cities_light_country_geoname_id_key").on(table.geonameId),
    unique("cities_light_country_code2_key").on(table.code2),
    unique("cities_light_country_code3_key").on(table.code3),
  ],
);

export const citiesLightRegion = pgTable(
  "cities_light_region",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "cities_light_region_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    nameAscii: varchar("name_ascii", { length: 200 }).notNull(),
    slug: varchar({ length: 50 }).notNull(),
    geonameId: integer("geoname_id"),
    alternateNames: text("alternate_names"),
    name: varchar({ length: 200 }).notNull(),
    displayName: varchar("display_name", { length: 200 }).notNull(),
    geonameCode: varchar("geoname_code", { length: 50 }),
    countryId: integer("country_id").notNull(),
    translations: jsonb().notNull(),
  },
  (table) => [
    index("cities_light_region_country_id_b2782d49").using(
      "btree",
      table.countryId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_region_geoname_code_1b0d4e58").using(
      "btree",
      table.geonameCode.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_region_geoname_code_1b0d4e58_like").using(
      "btree",
      table.geonameCode.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_region_name_775f9496").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_region_name_775f9496_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_region_name_ascii_f085cb82").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_region_name_ascii_f085cb82_like").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_region_slug_1653969f").using(
      "btree",
      table.slug.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_region_slug_1653969f_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.countryId],
      foreignColumns: [citiesLightCountry.id],
      name: "cities_light_region_country_id_b2782d49_fk_cities_li",
    }),
    unique("cities_light_region_country_id_slug_3dd02103_uniq").on(
      table.slug,
      table.countryId,
    ),
    unique("cities_light_region_geoname_id_key").on(table.geonameId),
    unique("cities_light_region_country_id_name_6e5b3799_uniq").on(
      table.name,
      table.countryId,
    ),
  ],
);

export const citiesLightSubregion = pgTable(
  "cities_light_subregion",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity({
      name: "cities_light_subregion_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    name: varchar({ length: 200 }).notNull(),
    nameAscii: varchar("name_ascii", { length: 200 }).notNull(),
    slug: varchar({ length: 50 }).notNull(),
    geonameId: integer("geoname_id"),
    alternateNames: text("alternate_names"),
    displayName: varchar("display_name", { length: 200 }).notNull(),
    geonameCode: varchar("geoname_code", { length: 50 }),
    countryId: integer("country_id").notNull(),
    regionId: integer("region_id"),
    translations: jsonb().notNull(),
  },
  (table) => [
    index("cities_light_subregion_country_id_9b32b484").using(
      "btree",
      table.countryId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_subregion_geoname_code_843acdc3").using(
      "btree",
      table.geonameCode.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_subregion_geoname_code_843acdc3_like").using(
      "btree",
      table.geonameCode.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_subregion_name_2882337e").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_subregion_name_2882337e_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_subregion_name_ascii_ecf9a336").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_subregion_name_ascii_ecf9a336_like").using(
      "btree",
      table.nameAscii.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("cities_light_subregion_region_id_c6e0b71f").using(
      "btree",
      table.regionId.asc().nullsLast().op("int4_ops"),
    ),
    index("cities_light_subregion_slug_43494546").using(
      "btree",
      table.slug.asc().nullsLast().op("text_ops"),
    ),
    index("cities_light_subregion_slug_43494546_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.countryId],
      foreignColumns: [citiesLightCountry.id],
      name: "cities_light_subregi_country_id_9b32b484_fk_cities_li",
    }),
    foreignKey({
      columns: [table.regionId],
      foreignColumns: [citiesLightRegion.id],
      name: "cities_light_subregi_region_id_c6e0b71f_fk_cities_li",
    }),
    unique("cities_light_subregion_geoname_id_key").on(table.geonameId),
  ],
);

export const storeWorkflowPolicy = pgTable(
  "store_workflow_policy",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_workflow_policy_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    version: integer().notNull(),
    text: text().notNull(),
    policy: jsonb(),
    review: jsonb().notNull(),
    publishedBy: varchar("published_by", { length: 255 }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    settingId: bigint("setting_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("store_workflow_policy_setting_id_f32c65ba").using(
      "btree",
      table.settingId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.settingId],
      foreignColumns: [storeWorkflowSetting.id],
      name: "store_workflow_polic_setting_id_f32c65ba_fk_store_wor",
    }),
    unique("unique_store_workflow_policy_version").on(
      table.version,
      table.settingId,
    ),
    check("store_workflow_policy_version_check", sql`version >= 0`),
  ],
);

export const djangoSession = pgTable(
  "django_session",
  {
    sessionKey: varchar("session_key", { length: 40 }).primaryKey().notNull(),
    sessionData: text("session_data").notNull(),
    expireDate: timestamp("expire_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    index("django_session_expire_date_a5c62663").using(
      "btree",
      table.expireDate.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("django_session_session_key_c0390e0f_like").using(
      "btree",
      table.sessionKey.asc().nullsLast().op("varchar_pattern_ops"),
    ),
  ],
);

export const chatbotWidgetCustomizationQuickActions = pgTable(
  "chatbot_widget_customization_quick_actions",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chatbot_widget_customization_quick_actions_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    chatbotwidgetcustomizationId: bigint("chatbotwidgetcustomization_id", {
      mode: "number",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    quickactionId: bigint("quickaction_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index(
      "chatbot_widget_customizati_chatbotwidgetcustomization_dbdfee1b",
    ).using(
      "btree",
      table.chatbotwidgetcustomizationId.asc().nullsLast().op("int8_ops"),
    ),
    index("chatbot_widget_customizati_quickaction_id_41680d88").using(
      "btree",
      table.quickactionId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.chatbotwidgetcustomizationId],
      foreignColumns: [chatbotWidgetCustomization.id],
      name: "chatbot_widget_custo_chatbotwidgetcustomi_dbdfee1b_fk_chatbot_w",
    }),
    foreignKey({
      columns: [table.quickactionId],
      foreignColumns: [quickAction.id],
      name: "chatbot_widget_custo_quickaction_id_41680d88_fk_quick_act",
    }),
    unique(
      "chatbot_widget_customiza_chatbotwidgetcustomizati_56a32df7_uniq",
    ).on(table.chatbotwidgetcustomizationId, table.quickactionId),
  ],
);

export const quickAction = pgTable("quick_action", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "quick_action_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  name: varchar({ length: 255 }).notNull(),
  message: text().notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
});

export const quickLink = pgTable(
  "quick_link",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "quick_link_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    url: varchar({ length: 200 }).notNull(),
    priority: integer(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    widgetId: bigint("widget_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("quick_link_widget_id_7a6f5641").using(
      "btree",
      table.widgetId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.widgetId],
      foreignColumns: [chatbotWidgetCustomization.id],
      name: "quick_link_widget_id_7a6f5641_fk_chatbot_w",
    }),
    check("quick_link_priority_check", sql`priority >= 0`),
  ],
);

export const store = pgTable(
  "store",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    code: varchar({ length: 255 }).notNull(),
    platform: varchar({ length: 20 }).notNull(),
    url: varchar({ length: 200 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    defaultLanguage: varchar("default_language", { length: 20 }).notNull(),
    widgetKey: text("widget_key").notNull(),
    isFollowUpsAllowed: boolean("is_follow_ups_allowed").notNull(),
    allowedIps: jsonb("allowed_ips").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    vectorStorageUsed: bigint("vector_storage_used", {
      mode: "number",
    }).notNull(),
    currency: varchar({ length: 3 }).notNull(),
    offerCodeVisibility: varchar("offer_code_visibility", {
      length: 10,
    }).notNull(),
    offersEnabled: boolean("offers_enabled").notNull(),
    threadInactivityTimeout: integer("thread_inactivity_timeout").notNull(),
    widgetLiveAt: timestamp("widget_live_at", {
      withTimezone: true,
      mode: "string",
    }),
    knowledgeScanStatus: varchar("knowledge_scan_status", {
      length: 10,
    }).notNull(),
    appUninstalledAt: timestamp("app_uninstalled_at", {
      withTimezone: true,
      mode: "string",
    }),
  },
  (table) => [
    index("store_code_5512d74c_like").using(
      "btree",
      table.code.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("store_name_fb31a80d_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("store_name_key").on(table.name),
    unique("store_code_key").on(table.code),
    check(
      "store_thread_inactivity_timeout_check",
      sql`thread_inactivity_timeout >= 0`,
    ),
    check("store_vector_storage_used_check", sql`vector_storage_used >= 0`),
  ],
);

export const otpStore = pgTable("otp_store", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "otp_store_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  threadId: varchar("thread_id", { length: 150 }),
  email: varchar({ length: 254 }).notNull(),
  otp: varchar({ length: 6 }).notNull(),
  isVerified: boolean("is_verified").notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
  expiresAt: timestamp("expires_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
});

export const chatbotWidgetCustomization = pgTable(
  "chatbot_widget_customization",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chatbot_widget_customization_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    primaryColor: varchar("primary_color", { length: 7 }),
    secondaryColor: varchar("secondary_color", { length: 7 }),
    tertiaryColor: varchar("tertiary_color", { length: 7 }),
    logo: varchar({ length: 255 }),
    welcomeMessage: varchar("welcome_message", { length: 500 }).notNull(),
    greetingMessage: varchar("greeting_message", { length: 180 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    aiDisclaimerDescription: text("ai_disclaimer_description").notNull(),
    aiDisclaimerTitle: varchar("ai_disclaimer_title", { length: 80 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "chatbot_widget_customization_store_id_c92a0380_fk_store_id",
    }),
    unique("chatbot_widget_customization_store_id_key").on(table.storeId),
  ],
);

export const chatThread = pgTable(
  "chat_thread",
  {
    id: uuid().primaryKey().notNull(),
    name: varchar({ length: 255 }),
    isActive: boolean("is_active").notNull(),
    followupLevel: integer("followup_level").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    externalId: varchar("external_id", { length: 255 }),
    source: varchar({ length: 20 }).notNull(),
    chatHandler: varchar("chat_handler", { length: 10 }).notNull(),
    chatHandlerUserId: integer("chat_handler_user_id"),
    aiResponding: boolean("ai_responding").notNull(),
    escalationTime: timestamp("escalation_time", {
      withTimezone: true,
      mode: "string",
    }),
    needEscalation: boolean("need_escalation").notNull(),
    closeReason: varchar("close_reason", { length: 20 }),
    closedById: integer("closed_by_id"),
    closedByType: varchar("closed_by_type", { length: 10 }),
    customerSegment: varchar("customer_segment", { length: 20 }).notNull(),
  },
  (table) => [
    index("chat_thread_chat_handler_44f4c9ad").using(
      "btree",
      table.chatHandler.asc().nullsLast().op("text_ops"),
    ),
    index("chat_thread_chat_handler_44f4c9ad_like").using(
      "btree",
      table.chatHandler.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_thread_chat_handler_user_id_b6c39021").using(
      "btree",
      table.chatHandlerUserId.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_thread_close_reason_35647e41").using(
      "btree",
      table.closeReason.asc().nullsLast().op("text_ops"),
    ),
    index("chat_thread_close_reason_35647e41_like").using(
      "btree",
      table.closeReason.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_thread_closed_by_id_bc9b3723").using(
      "btree",
      table.closedById.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_thread_closed_by_type_e3e64760").using(
      "btree",
      table.closedByType.asc().nullsLast().op("text_ops"),
    ),
    index("chat_thread_closed_by_type_e3e64760_like").using(
      "btree",
      table.closedByType.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_thread_customer_id_31f2879e").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_thread_external_id_781a6db4").using(
      "btree",
      table.externalId.asc().nullsLast().op("text_ops"),
    ),
    index("chat_thread_external_id_781a6db4_like").using(
      "btree",
      table.externalId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_thread_store_id_b856f451").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("uniq_store_external_thread")
      .using(
        "btree",
        table.storeId.asc().nullsLast().op("text_ops"),
        table.externalId.asc().nullsLast().op("text_ops"),
      )
      .where(sql`(external_id IS NOT NULL)`),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "chat_thread_customer_id_31f2879e_fk_chat_customer_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "chat_thread_store_id_b856f451_fk_store_id",
    }),
  ],
);

export const chatBotevent = pgTable(
  "chat_botevent",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_botevent_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    eventType: varchar("event_type", { length: 50 }).notNull(),
    productId: varchar("product_id", { length: 100 }),
    productName: varchar("product_name", { length: 255 }),
    category: varchar({ length: 255 }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
    products: jsonb(),
  },
  (table) => [
    index("botevent_thread_type_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("text_ops"),
      table.eventType.asc().nullsLast().op("text_ops"),
    ),
    index("chat_botevent_thread_id_aad111f3").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "chat_botevent_thread_id_aad111f3_fk_chat_thread_id",
    }),
  ],
);

export const ticketTagSlaPolicy = pgTable(
  "ticket_tag_sla_policy",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_tag_sla_policy_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    firstReplyMinutes: integer("first_reply_minutes"),
    everyReplyMinutes: integer("every_reply_minutes"),
    resolutionMinutes: integer("resolution_minutes"),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    tagId: bigint("tag_id", { mode: "number" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tagId],
      foreignColumns: [ticketTag.id],
      name: "ticket_tag_sla_policy_tag_id_1c2cb290_fk_ticket_tag_id",
    }),
    unique("ticket_tag_sla_policy_tag_id_key").on(table.tagId),
    check(
      "ticket_tag_sla_policy_every_reply_minutes_check",
      sql`every_reply_minutes >= 0`,
    ),
    check(
      "ticket_tag_sla_policy_first_reply_minutes_check",
      sql`first_reply_minutes >= 0`,
    ),
    check(
      "ticket_tag_sla_policy_has_a_target",
      sql`(every_reply_minutes IS NOT NULL) OR (first_reply_minutes IS NOT NULL) OR (resolution_minutes IS NOT NULL)`,
    ),
    check(
      "ticket_tag_sla_policy_resolution_minutes_check",
      sql`resolution_minutes >= 0`,
    ),
  ],
);

export const chatbotFeedback = pgTable(
  "chatbot_feedback",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chatbot_feedback_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    rating: varchar({ length: 10 }).notNull(),
    feedbackMessage: varchar("feedback_message", { length: 500 }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    chatMessageId: bigint("chat_message_id", { mode: "number" }),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    index("chatbot_fee_thread__ce8e5f_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("chatbot_feedback_chat_message_id_253617b0").using(
      "btree",
      table.chatMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("chatbot_feedback_thread_id_e45b9eb9").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.chatMessageId],
      foreignColumns: [chatHistory.id],
      name: "chatbot_feedback_chat_message_id_253617b0_fk_chat_history_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "chatbot_feedback_thread_id_e45b9eb9_fk_chat_thread_id",
    }),
  ],
);

export const chatAddress = pgTable(
  "chat_address",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_address_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    street: jsonb(),
    countryId: varchar("country_id", { length: 3 }),
    region: varchar({ length: 100 }),
    city: varchar({ length: 100 }),
    postcode: varchar({ length: 20 }),
    telephone: varchar({ length: 20 }),
    defaultBilling: boolean("default_billing").notNull(),
    defaultShipping: boolean("default_shipping").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }).notNull(),
    company: varchar({ length: 255 }).notNull(),
    externalId: varchar("external_id", { length: 50 }).notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    metadata: jsonb().notNull(),
  },
  (table) => [
    index("chat_address_customer_id_f707e8c0").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_address_external_id_4d2d2978").using(
      "btree",
      table.externalId.asc().nullsLast().op("text_ops"),
    ),
    index("chat_address_external_id_4d2d2978_like").using(
      "btree",
      table.externalId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    uniqueIndex("unique_address_per_customer_external_id")
      .using(
        "btree",
        table.customerId.asc().nullsLast().op("text_ops"),
        table.externalId.asc().nullsLast().op("int8_ops"),
      )
      .where(sql`(NOT ((external_id)::text = ''::text))`),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "chat_address_customer_id_f707e8c0_fk_chat_customer_id",
    }),
  ],
);

export const sentimentAnalysis = pgTable(
  "sentiment_analysis",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "sentiment_analysis_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    totalQueries: integer("total_queries").notNull(),
    resolvedQueries: integer("resolved_queries").notNull(),
    unresolvedQueries: integer("unresolved_queries").notNull(),
    resolvedQueriesList: jsonb("resolved_queries_list").notNull(),
    unresolvedQueriesList: jsonb("unresolved_queries_list").notNull(),
    topIntent: varchar("top_intent", { length: 50 }).notNull(),
    searchKeywords: jsonb("search_keywords").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "sentiment_analysis_thread_id_ad847984_fk_chat_thread_id",
    }),
    unique("sentiment_analysis_thread_id_key").on(table.threadId),
  ],
);

export const sessionResolutionVerdict = pgTable(
  "session_resolution_verdict",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "session_resolution_verdict_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    verdict: varchar({ length: 20 }).notNull(),
    reason: text(),
    confidence: doublePrecision().notNull(),
    totalQueries: integer("total_queries").notNull(),
    resolvedCount: integer("resolved_count").notNull(),
    unresolvedCount: integer("unresolved_count").notNull(),
    querySummaries: jsonb("query_summaries").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    index("session_resolution_verdict_store_id_d0e896c1").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "session_resolution_verdict_store_id_d0e896c1_fk_store_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "session_resolution_verdict_thread_id_72042b2d_fk_chat_thread_id",
    }),
    unique("session_resolution_verdict_thread_id_key").on(table.threadId),
  ],
);

export const supportTicket = pgTable(
  "support_ticket",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    status: varchar({ length: 20 }).notNull(),
    subject: varchar({ length: 500 }).notNull(),
    description: text().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "string" }),
    resolvedAt: timestamp("resolved_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    threadId: uuid("thread_id"),
    priority: varchar({ length: 10 }).notNull(),
    channel: varchar({ length: 30 }).notNull(),
    closedById: integer("closed_by_id"),
    closedSource: varchar("closed_source", { length: 30 }),
    isRead: boolean("is_read").notNull(),
    resolvedById: integer("resolved_by_id"),
    resolvedSource: varchar("resolved_source", { length: 30 }),
    internalAssigneeId: integer("internal_assignee_id"),
    snoozedAt: timestamp("snoozed_at", { withTimezone: true, mode: "string" }),
    snoozedById: integer("snoozed_by_id"),
    snoozedUntil: timestamp("snoozed_until", {
      withTimezone: true,
      mode: "string",
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    orderId: bigint("order_id", { mode: "number" }),
    createdByType: varchar("created_by_type", { length: 20 }).notNull(),
    language: varchar({ length: 10 }).notNull(),
    sentiment: varchar({ length: 20 }).notNull(),
    ticketId: varchar("ticket_id", { length: 50 }),
    createdById: integer("created_by_id"),
    reopenCount: integer("reopen_count").notNull(),
    slaEveryReplyBreachedAt: timestamp("sla_every_reply_breached_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaEveryReplyCompletedAt: timestamp("sla_every_reply_completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaEveryReplyDueAt: timestamp("sla_every_reply_due_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaEveryReplyStartedAt: timestamp("sla_every_reply_started_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaFirstReplyBreachedAt: timestamp("sla_first_reply_breached_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaFirstReplyCompletedAt: timestamp("sla_first_reply_completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaFirstReplyDueAt: timestamp("sla_first_reply_due_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaFirstReplyStartedAt: timestamp("sla_first_reply_started_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaNextDueAt: timestamp("sla_next_due_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaResolutionBreachedAt: timestamp("sla_resolution_breached_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaResolutionCompletedAt: timestamp("sla_resolution_completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaResolutionDueAt: timestamp("sla_resolution_due_at", {
      withTimezone: true,
      mode: "string",
    }),
    slaResolutionStartedAt: timestamp("sla_resolution_started_at", {
      withTimezone: true,
      mode: "string",
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    slaTagId: bigint("sla_tag_id", { mode: "number" }),
    customerSegment: varchar("customer_segment", { length: 20 }).notNull(),
  },
  (table) => [
    index("idx_ticket_sla_next_due")
      .using(
        "btree",
        table.slaNextDueAt.asc().nullsLast().op("timestamptz_ops"),
      )
      .where(
        sql`((sla_next_due_at IS NOT NULL) AND ((status)::text = ANY ((ARRAY['open'::character varying, 'reopen'::character varying])::text[])))`,
      ),
    index("support_tic_custome_b1ab40_idx").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_tic_status_363e60_idx").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("support_tic_store_i_9bc370_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_tic_thread__d6c413_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
      table.createdAt.asc().nullsLast().op("uuid_ops"),
    ),
    index("support_ticket_closed_by_id_14e6833c").using(
      "btree",
      table.closedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_created_by_id_3fc59c9f").using(
      "btree",
      table.createdById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_customer_id_21b0e471").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_internal_assignee_id_195405d8").using(
      "btree",
      table.internalAssigneeId.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_order_id_478cd7c5").using(
      "btree",
      table.orderId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_resolved_by_id_9fd48976").using(
      "btree",
      table.resolvedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_sla_tag_id_a1c18cf9").using(
      "btree",
      table.slaTagId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_snoozed_by_id_0409463f").using(
      "btree",
      table.snoozedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_store_id_e4602dd4").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_thread_id_2978cb77").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    index("support_ticket_ticket_id_1a256933_like").using(
      "btree",
      table.ticketId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "support_ticket_customer_id_21b0e471_fk_chat_customer_id",
    }),
    foreignKey({
      columns: [table.orderId],
      foreignColumns: [chatCustomerorder.id],
      name: "support_ticket_order_id_478cd7c5_fk_chat_customerorder_id",
    }),
    foreignKey({
      columns: [table.slaTagId],
      foreignColumns: [ticketTag.id],
      name: "support_ticket_sla_tag_id_a1c18cf9_fk_ticket_tag_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "support_ticket_store_id_e4602dd4_fk_store_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "support_ticket_thread_id_2978cb77_fk_chat_thread_id",
    }),
    unique("support_ticket_ticket_id_key").on(table.ticketId),
    check("support_ticket_reopen_count_check", sql`reopen_count >= 0`),
  ],
);

export const aiInsights = pgTable(
  "ai_insights",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ai_insights_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    underperformingCases: jsonb("underperforming_cases").notNull(),
    overperformingCases: jsonb("overperforming_cases").notNull(),
    resolutionSuccessRate: numeric("resolution_success_rate", {
      precision: 5,
      scale: 2,
    }).notNull(),
    reasonForScore: text("reason_for_score").notNull(),
    tags: jsonb().notNull(),
    aiInsightRequired: boolean("ai_insight_required").notNull(),
    nextActionableItems: jsonb("next_actionable_items").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
    conversationSummary: text("conversation_summary"),
  },
  (table) => [
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "ai_insights_thread_id_ff0c2d42_fk_chat_thread_id",
    }),
    unique("ai_insights_thread_id_key").on(table.threadId),
  ],
);

export const userMetadata = pgTable(
  "user_metadata",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "user_metadata_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    customerName: varchar("customer_name", { length: 255 }),
    geoLocation: varchar("geo_location", { length: 255 }),
    ipAddress: inet("ip_address"),
    deviceType: varchar("device_type", { length: 100 }),
    browser: varchar({ length: 100 }),
    os: varchar({ length: 100 }),
    initialCartData: jsonb("initial_cart_data").notNull(),
    updatedCartData: jsonb("updated_cart_data").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
    cartStatus: varchar("cart_status", { length: 20 }).notNull(),
    viewedProducts: jsonb("viewed_products").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "user_metadata_thread_id_368d9e3f_fk_chat_thread_id",
    }),
    unique("user_metadata_thread_id_key").on(table.threadId),
  ],
);

export const chatCustomerorder = pgTable(
  "chat_customerorder",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_customerorder_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    orderId: varchar("order_id", { length: 100 }).notNull(),
    orderNumber: varchar("order_number", { length: 50 }).notNull(),
    name: varchar({ length: 50 }).notNull(),
    confirmationNumber: varchar("confirmation_number", { length: 100 }),
    customerEmail: varchar("customer_email", { length: 254 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 50 }).notNull(),
    financialStatus: varchar("financial_status", { length: 50 }).notNull(),
    fulfillmentStatus: varchar("fulfillment_status", { length: 50 }),
    confirmed: boolean().notNull(),
    cancelledAt: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "string",
    }),
    cancelReason: varchar("cancel_reason", { length: 255 }).notNull(),
    statusHistory: jsonb("status_history"),
    currency: varchar({ length: 10 }).notNull(),
    totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
    subtotalPrice: numeric("subtotal_price", {
      precision: 12,
      scale: 2,
    }).notNull(),
    totalTax: numeric("total_tax", { precision: 12, scale: 2 }).notNull(),
    totalDiscounts: numeric("total_discounts", {
      precision: 12,
      scale: 2,
    }).notNull(),
    totalShipping: numeric("total_shipping", {
      precision: 12,
      scale: 2,
    }).notNull(),
    totalPriceUsd: numeric("total_price_usd", { precision: 12, scale: 2 }),
    totalPaid: numeric("total_paid", { precision: 12, scale: 2 }).notNull(),
    totalOutstanding: numeric("total_outstanding", {
      precision: 12,
      scale: 2,
    }).notNull(),
    totalRefunded: numeric("total_refunded", {
      precision: 12,
      scale: 2,
    }).notNull(),
    discountCodes: jsonb("discount_codes"),
    gateway: varchar({ length: 100 }).notNull(),
    paymentDetails: jsonb("payment_details"),
    paymentTerms: jsonb("payment_terms"),
    shippingAddress: jsonb("shipping_address"),
    billingAddress: jsonb("billing_address"),
    shippingLines: jsonb("shipping_lines"),
    trackingCompany: varchar("tracking_company", { length: 100 }),
    trackingNumber: varchar("tracking_number", { length: 100 }),
    trackingUrl: varchar("tracking_url", { length: 1000 }),
    orderStatusUrl: varchar("order_status_url", { length: 1000 }).notNull(),
    landingSite: varchar("landing_site", { length: 2000 }),
    tags: varchar({ length: 500 }).notNull(),
    note: text().notNull(),
    noteAttributes: jsonb("note_attributes"),
    items: jsonb(),
    fulfillments: jsonb(),
    refunds: jsonb(),
    rawData: jsonb("raw_data"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    processedAt: timestamp("processed_at", {
      withTimezone: true,
      mode: "string",
    }),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
    recordCreatedAt: timestamp("record_created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    recordUpdatedAt: timestamp("record_updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }).notNull(),
    shippingMethod: varchar("shipping_method", { length: 100 }),
    products: jsonb(),
  },
  (table) => [
    index("chat_custom_created_cbf142_idx").using(
      "btree",
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("chat_custom_custome_4d7ae4_idx").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_custom_custome_f18652_idx").using(
      "btree",
      table.customerEmail.asc().nullsLast().op("text_ops"),
    ),
    index("chat_custom_financi_5df63e_idx").using(
      "btree",
      table.financialStatus.asc().nullsLast().op("text_ops"),
    ),
    index("chat_custom_fulfill_900a2e_idx").using(
      "btree",
      table.fulfillmentStatus.asc().nullsLast().op("text_ops"),
    ),
    index("chat_custom_order_n_be1dd8_idx").using(
      "btree",
      table.orderNumber.asc().nullsLast().op("text_ops"),
    ),
    index("chat_customerorder_customer_email_a4c8d820").using(
      "btree",
      table.customerEmail.asc().nullsLast().op("text_ops"),
    ),
    index("chat_customerorder_customer_email_a4c8d820_like").using(
      "btree",
      table.customerEmail.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_customerorder_customer_id_23fe8bbb").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_customerorder_order_id_c520d70b_like").using(
      "btree",
      table.orderId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("chat_customerorder_order_number_bc81e209").using(
      "btree",
      table.orderNumber.asc().nullsLast().op("text_ops"),
    ),
    index("chat_customerorder_order_number_bc81e209_like").using(
      "btree",
      table.orderNumber.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "chat_customerorder_customer_id_23fe8bbb_fk_chat_customer_id",
    }),
    unique("chat_customerorder_order_id_key").on(table.orderId),
  ],
);

export const fraudFlag = pgTable(
  "fraud_flag",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "fraud_flag_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    flagType: varchar("flag_type", { length: 30 }).notNull(),
    severity: varchar({ length: 10 }).notNull(),
    userMessage: text("user_message").notNull(),
    reason: varchar({ length: 500 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    chatMessageId: bigint("chat_message_id", { mode: "number" }),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    index("fraud_flag_chat_message_id_454a6d33").using(
      "btree",
      table.chatMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("fraud_flag_flag_ty_bf4569_idx").using(
      "btree",
      table.flagType.asc().nullsLast().op("text_ops"),
    ),
    index("fraud_flag_severit_271a2c_idx").using(
      "btree",
      table.severity.asc().nullsLast().op("text_ops"),
    ),
    index("fraud_flag_thread__f0e650_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("fraud_flag_thread_id_f2c39240").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.chatMessageId],
      foreignColumns: [chatHistory.id],
      name: "fraud_flag_chat_message_id_454a6d33_fk_chat_history_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "fraud_flag_thread_id_f2c39240_fk_chat_thread_id",
    }),
  ],
);

export const storeCredentials = pgTable(
  "store_credentials",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_credentials_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    baseUrl: varchar("base_url", { length: 200 }).notNull(),
    storefrontToken: text("storefront_token"),
    adminAccessToken: text("admin_access_token"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    adminTokenExpiresAt: timestamp("admin_token_expires_at", {
      withTimezone: true,
      mode: "string",
    }),
    refreshToken: text("refresh_token"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
      mode: "string",
    }),
    clientId: text("client_id"),
    clientSecret: text("client_secret"),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "store_credentials_store_id_3c6945c8_fk_store_id",
    }),
    unique("store_credentials_store_id_key").on(table.storeId),
  ],
);

export const ticketAttachment = pgTable(
  "ticket_attachment",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_attachment_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    file: varchar({ length: 100 }),
    contentType: varchar("content_type", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    messageId: bigint("message_id", { mode: "number" }).notNull(),
    fileUrl: varchar("file_url", { length: 1000 }).notNull(),
  },
  (table) => [
    index("ticket_attachment_message_id_287c5d7e").using(
      "btree",
      table.messageId.asc().nullsLast().op("int8_ops"),
    ),
    index("ticket_attachment_ticket_id_7b8af783").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [ticketMessage.id],
      name: "ticket_attachment_message_id_287c5d7e_fk_ticket_message_id",
    }),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "ticket_attachment_ticket_id_7b8af783_fk_support_ticket_id",
    }),
  ],
);

export const ticketMessage = pgTable(
  "ticket_message",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_message_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    subject: varchar({ length: 500 }).notNull(),
    message: text().notNull(),
    senderType: varchar("sender_type", { length: 20 }).notNull(),
    messageDirection: varchar("message_direction", { length: 30 }).notNull(),
    messageType: varchar("message_type", { length: 30 }).notNull(),
    platform: varchar({ length: 30 }).notNull(),
    channel: varchar({ length: 30 }).notNull(),
    contentType: varchar("content_type", { length: 30 }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    agentId: integer("agent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
    externalId: varchar("external_id", { length: 255 }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    parentId: bigint("parent_id", { mode: "number" }),
    parentExternalId: varchar("parent_external_id", { length: 255 }),
  },
  (table) => [
    index("ticket_mess_platfor_f4aaf8_idx").using(
      "btree",
      table.platform.asc().nullsLast().op("text_ops"),
    ),
    index("ticket_mess_ticket__114d11_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("int8_ops"),
    ),
    index("ticket_message_agent_id_ffbf1b97").using(
      "btree",
      table.agentId.asc().nullsLast().op("int4_ops"),
    ),
    index("ticket_message_customer_id_9215514f").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("ticket_message_parent_id_06b85df4").using(
      "btree",
      table.parentId.asc().nullsLast().op("int8_ops"),
    ),
    index("ticket_message_ticket_id_16aa0082").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "ticket_message_customer_id_9215514f_fk_chat_customer_id",
    }),
    foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "ticket_message_parent_id_06b85df4_fk_ticket_message_id",
    }),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "ticket_message_ticket_id_16aa0082_fk_support_ticket_id",
    }),
  ],
);

export const supportTicketChannel = pgTable(
  "support_ticket_channel",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_channel_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    platform: varchar({ length: 30 }).notNull(),
    providerTicketId: varchar("provider_ticket_id", { length: 255 }),
    providerTicketUrl: varchar("provider_ticket_url", { length: 500 }),
    providerStatus: varchar("provider_status", { length: 100 }),
    providerAssigneeId: varchar("provider_assignee_id", { length: 255 }),
    providerAssigneeName: varchar("provider_assignee_name", { length: 255 }),
    providerAssigneeEmail: varchar("provider_assignee_email", { length: 254 }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("support_tic_provide_bc413b_idx").using(
      "btree",
      table.providerTicketId.asc().nullsLast().op("text_ops"),
    ),
    index("support_tic_ticket__871929_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
      table.platform.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_channel_ticket_id_6d89b145").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "support_ticket_channel_ticket_id_6d89b145_fk_support_ticket_id",
    }),
  ],
);

export const supportTicketTags = pgTable(
  "support_ticket_tags",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_tags_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    supportticketId: bigint("supportticket_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    tickettagId: bigint("tickettag_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("support_ticket_tags_supportticket_id_d225e33a").using(
      "btree",
      table.supportticketId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_tags_tickettag_id_654c2e68").using(
      "btree",
      table.tickettagId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.supportticketId],
      foreignColumns: [supportTicket.id],
      name: "support_ticket_tags_supportticket_id_d225e33a_fk_support_t",
    }),
    foreignKey({
      columns: [table.tickettagId],
      foreignColumns: [ticketTag.id],
      name: "support_ticket_tags_tickettag_id_654c2e68_fk_ticket_tag_id",
    }),
    unique(
      "support_ticket_tags_supportticket_id_tickettag_id_fbb01dc9_uniq",
    ).on(table.supportticketId, table.tickettagId),
  ],
);

export const storeIntegration = pgTable(
  "store_integration",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_integration_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    integrationId: bigint("integration_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("store_integration_integration_id_9fe693af").using(
      "btree",
      table.integrationId.asc().nullsLast().op("int8_ops"),
    ),
    index("store_integration_store_id_38acbb75").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "store_integration_store_id_38acbb75_fk_store_id",
    }),
    unique("unique_store_integration").on(table.integrationId, table.storeId),
  ],
);

export const storeIntegrationAttribute = pgTable(
  "store_integration_attribute",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_integration_attribute_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    key: varchar({ length: 255 }).notNull(),
    value: text().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeIntegrationId: bigint("store_integration_id", {
      mode: "number",
    }).notNull(),
  },
  (table) => [
    index("store_integration_attribute_store_integration_id_1cf271b2").using(
      "btree",
      table.storeIntegrationId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeIntegrationId],
      foreignColumns: [storeIntegration.id],
      name: "store_integration_at_store_integration_id_1cf271b2_fk_store_int",
    }),
    unique("unique_store_integration_attribute").on(
      table.key,
      table.storeIntegrationId,
    ),
  ],
);

export const ticketMessageDraft = pgTable(
  "ticket_message_draft",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_message_draft_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    message: text().notNull(),
    draftType: varchar("draft_type", { length: 20 }).notNull(),
    version: integer().notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    agentId: integer("agent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
    createdById: integer("created_by_id"),
  },
  (table) => [
    index("ticket_mess_draft_t_0b62e8_idx").using(
      "btree",
      table.draftType.asc().nullsLast().op("text_ops"),
    ),
    index("ticket_mess_ticket__f863ce_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int4_ops"),
      table.agentId.asc().nullsLast().op("int8_ops"),
    ),
    index("ticket_message_draft_agent_id_ab6892be").using(
      "btree",
      table.agentId.asc().nullsLast().op("int4_ops"),
    ),
    index("ticket_message_draft_created_by_id_9b6f0df1").using(
      "btree",
      table.createdById.asc().nullsLast().op("int4_ops"),
    ),
    index("ticket_message_draft_ticket_id_8604410e").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "ticket_message_draft_ticket_id_8604410e_fk_support_ticket_id",
    }),
    unique("unique_ticket_agent_message_draft").on(
      table.agentId,
      table.ticketId,
    ),
    check("ticket_message_draft_version_check", sql`version >= 0`),
  ],
);

export const ticketTag = pgTable(
  "ticket_tag",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_tag_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    color: varchar({ length: 20 }).notNull(),
    description: text().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }),
    isActive: boolean("is_active").notNull(),
    isPredefined: boolean("is_predefined").notNull(),
  },
  (table) => [
    index("ticket_tag_store_id_febdedb1").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("unique_ticket_tag_name_per_store").using(
      "btree",
      sql`store_id`,
      sql`lower((name)::text)`,
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "ticket_tag_store_id_febdedb1_fk_store_id",
    }),
  ],
);

export const supportTicketAssignmentAudit = pgTable(
  "support_ticket_assignment_audit",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_assignment_audit_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    assignedById: integer("assigned_by_id"),
    fromAgentId: integer("from_agent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
    toAgentId: integer("to_agent_id"),
  },
  (table) => [
    index("support_tic_ticket__3dbeaa_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("support_tic_to_agen_0460b4_idx").using(
      "btree",
      table.toAgentId.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_assignment_audit_assigned_by_id_80154e5a").using(
      "btree",
      table.assignedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_assignment_audit_from_agent_id_42927410").using(
      "btree",
      table.fromAgentId.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_assignment_audit_ticket_id_80eca62b").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    index("support_ticket_assignment_audit_to_agent_id_023ba199").using(
      "btree",
      table.toAgentId.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "support_ticket_assig_ticket_id_80eca62b_fk_support_t",
    }),
  ],
);

export const supportTicketStatusAudit = pgTable(
  "support_ticket_status_audit",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_status_audit_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    fromStatus: varchar("from_status", { length: 20 }),
    toStatus: varchar("to_status", { length: 20 }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    changedById: integer("changed_by_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("support_tic_ticket__7dfbbb_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("support_tic_to_stat_23f846_idx").using(
      "btree",
      table.toStatus.asc().nullsLast().op("text_ops"),
    ),
    index("support_ticket_status_audit_changed_by_id_38d5a178").using(
      "btree",
      table.changedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_status_audit_ticket_id_1ab8133d").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "support_ticket_statu_ticket_id_1ab8133d_fk_support_t",
    }),
  ],
);

export const ticketCopilotMessage = pgTable(
  "ticket_copilot_message",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ticket_copilot_message_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    sender: varchar({ length: 20 }).notNull(),
    action: varchar({ length: 20 }).notNull(),
    message: text().notNull(),
    metadata: jsonb().notNull(),
    feedback: varchar({ length: 10 }),
    feedbackMessage: varchar("feedback_message", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    agentId: integer("agent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("ticket_copi_ticket__8203c4_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("ticket_copi_ticket__f9ca78_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("timestamptz_ops"),
      table.action.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("ticket_copilot_message_agent_id_e4da66e5").using(
      "btree",
      table.agentId.asc().nullsLast().op("int4_ops"),
    ),
    index("ticket_copilot_message_ticket_id_004e44de").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "ticket_copilot_message_ticket_id_004e44de_fk_support_ticket_id",
    }),
    check(
      "copilot_feedback_message_only_for_bad",
      sql`((feedback_message)::text = ''::text) OR ((feedback)::text = 'bad'::text)`,
    ),
    check(
      "copilot_feedback_only_on_ai_messages",
      sql`(feedback IS NULL) OR ((sender)::text = 'ai'::text)`,
    ),
  ],
);

export const neverSayRules = pgTable(
  "never_say_rules",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "never_say_rules_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    noHollowApologies: boolean("no_hollow_apologies").notNull(),
    neverRevealAiUnprompted: boolean("never_reveal_ai_unprompted").notNull(),
    doNotSayPhrases: jsonb("do_not_say_phrases").notNull(),
    forbiddenClaims: jsonb("forbidden_claims").notNull(),
    requiredLegalPhrases: jsonb("required_legal_phrases").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "never_say_rules_store_id_9293ed10_fk_store_id",
    }),
    unique("never_say_rules_store_id_key").on(table.storeId),
  ],
);

export const vocabulary = pgTable(
  "vocabulary",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "vocabulary_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    preferredPhrases: jsonb("preferred_phrases").notNull(),
    bannedWords: jsonb("banned_words").notNull(),
    signaturePhrases: jsonb("signature_phrases").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "vocabulary_store_id_599134c7_fk_store_id",
    }),
    unique("vocabulary_store_id_key").on(table.storeId),
  ],
);

export const personaIdentity = pgTable(
  "persona_identity",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "persona_identity_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    roleDescription: varchar("role_description", { length: 255 }).notNull(),
    selfReference: varchar("self_reference", { length: 10 }).notNull(),
    emailSignature: varchar("email_signature", { length: 255 }).notNull(),
    backstory: text().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    name: varchar({ length: 100 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "persona_identity_store_id_591e4b25_fk_store_id",
    }),
    unique("persona_identity_store_id_key").on(table.storeId),
  ],
);

export const chatHistory = pgTable(
  "chat_history",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_history_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    role: varchar({ length: 20 }).notNull(),
    jsonContent: jsonb("json_content").notNull(),
    messageType: varchar("message_type", { length: 30 }).notNull(),
    responseTime: doublePrecision("response_time").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    threadId: uuid("thread_id").notNull(),
    workflow: varchar({ length: 100 }),
    message: text().notNull(),
    imageUrl: jsonb("image_url"),
    messagedById: integer("messaged_by_id"),
    totalCost: numeric("total_cost", { precision: 12, scale: 8 }).notNull(),
    totalInputTokens: integer("total_input_tokens").notNull(),
    totalOutputTokens: integer("total_output_tokens").notNull(),
    confidence: doublePrecision(),
    sourceUsed: varchar("source_used", { length: 255 }).notNull(),
    isAnswered: boolean("is_answered"),
    metadata: jsonb().notNull(),
  },
  (table) => [
    index("chat_histor_created_2850f7_idx").using(
      "btree",
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("chat_histor_is_answ_a49756_idx").using(
      "btree",
      table.isAnswered.asc().nullsLast().op("bool_ops"),
      table.createdAt.asc().nullsLast().op("bool_ops"),
    ),
    index("chat_histor_message_aee83b_idx").using(
      "btree",
      table.messageType.asc().nullsLast().op("text_ops"),
    ),
    index("chat_histor_role_2d2777_idx").using(
      "btree",
      table.role.asc().nullsLast().op("text_ops"),
    ),
    index("chat_histor_thread__381e32_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    index("chat_history_messaged_by_id_3c647c76").using(
      "btree",
      table.messagedById.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_history_thread_id_4bac8b19").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "chat_history_thread_id_4bac8b19_fk_chat_thread_id",
    }),
    check(
      "chat_history_total_input_tokens_check",
      sql`total_input_tokens >= 0`,
    ),
    check(
      "chat_history_total_output_tokens_check",
      sql`total_output_tokens >= 0`,
    ),
  ],
);

export const toneStyle = pgTable(
  "tone_style",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "tone_style_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    presetId: bigint("preset_id", { mode: "number" }).notNull(),
    warmth: smallint().notNull(),
    formality: smallint().notNull(),
    energy: smallint().notNull(),
    playfulness: smallint().notNull(),
    directness: smallint().notNull(),
    answerLength: varchar("answer_length", { length: 10 }).notNull(),
    regionalSpelling: varchar("regional_spelling", { length: 5 }).notNull(),
    useBulletPoints: boolean("use_bullet_points").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    emojiPolicy: varchar("emoji_policy", { length: 10 }).notNull(),
    exclamationMarksPolicy: varchar("exclamation_marks_policy", {
      length: 10,
    }).notNull(),
  },
  (table) => [
    index("tone_style_preset_id_4a487003").using(
      "btree",
      table.presetId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "tone_style_store_id_b6e0aeaf_fk_store_id",
    }),
    unique("tone_style_store_id_key").on(table.storeId),
    check("tone_style_directness_check", sql`directness >= 0`),
    check("tone_style_energy_check", sql`energy >= 0`),
    check("tone_style_formality_check", sql`formality >= 0`),
    check("tone_style_playfulness_check", sql`playfulness >= 0`),
    check("tone_style_warmth_check", sql`warmth >= 0`),
  ],
);

export const vocabularyWordReplacements = pgTable(
  "vocabulary_word_replacements",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "vocabulary_word_replacements_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    vocabularyId: bigint("vocabulary_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    wordreplacementId: bigint("wordreplacement_id", {
      mode: "number",
    }).notNull(),
  },
  (table) => [
    index("vocabulary_word_replacements_vocabulary_id_37a9c4c7").using(
      "btree",
      table.vocabularyId.asc().nullsLast().op("int8_ops"),
    ),
    index("vocabulary_word_replacements_wordreplacement_id_322e70a7").using(
      "btree",
      table.wordreplacementId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.vocabularyId],
      foreignColumns: [vocabulary.id],
      name: "vocabulary_word_repl_vocabulary_id_37a9c4c7_fk_vocabular",
    }),
    foreignKey({
      columns: [table.wordreplacementId],
      foreignColumns: [wordReplacement.id],
      name: "vocabulary_word_repl_wordreplacement_id_322e70a7_fk_word_repl",
    }),
    unique(
      "vocabulary_word_replacem_vocabulary_id_wordreplac_fee69a97_uniq",
    ).on(table.vocabularyId, table.wordreplacementId),
  ],
);

export const wordReplacement = pgTable("word_replacement", {
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "word_replacement_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
    cache: 1,
  }),
  sayWord: varchar("say_word", { length: 255 }).notNull(),
  replaceWord: varchar("replace_word", { length: 255 }).notNull(),
  isActive: boolean("is_active").notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
});

export const socialSubscription = pgTable(
  "social_subscription",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_subscription_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    provider: varchar({ length: 50 }).notNull(),
    externalUserId: varchar("external_user_id", { length: 255 }).notNull(),
    externalUserEmail: varchar("external_user_email", {
      length: 254,
    }).notNull(),
    externalUserName: varchar("external_user_name", { length: 255 }).notNull(),
    status: varchar({ length: 50 }).notNull(),
    scopes: jsonb().notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    tokenExpiresAt: timestamp("token_expires_at", {
      withTimezone: true,
      mode: "string",
    }),
    tokenRefreshedAt: timestamp("token_refreshed_at", {
      withTimezone: true,
      mode: "string",
    }),
    lastError: text("last_error").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    connectedById: integer("connected_by_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    externalUserPictureUrl: varchar("external_user_picture_url", {
      length: 1000,
    }).notNull(),
  },
  (table) => [
    index("social_subscription_connected_by_id_d683f5ac").using(
      "btree",
      table.connectedById.asc().nullsLast().op("int4_ops"),
    ),
    index("social_subscription_store_id_b97ee9e2").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "social_subscription_store_id_b97ee9e2_fk_store_id",
    }),
    unique("uniq_subscription_provider_user").on(
      table.provider,
      table.externalUserId,
      table.storeId,
    ),
  ],
);

export const socialConnectedAccount = pgTable(
  "social_connected_account",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_connected_account_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    channelType: varchar("channel_type", { length: 50 }).notNull(),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    username: varchar({ length: 255 }).notNull(),
    profilePictureUrl: varchar("profile_picture_url", {
      length: 1000,
    }).notNull(),
    accessToken: text("access_token"),
    tokenExpiresAt: timestamp("token_expires_at", {
      withTimezone: true,
      mode: "string",
    }),
    webhookStatus: varchar("webhook_status", { length: 50 }).notNull(),
    subscribedFields: jsonb("subscribed_fields").notNull(),
    webhookSubscribedAt: timestamp("webhook_subscribed_at", {
      withTimezone: true,
      mode: "string",
    }),
    lastEventAt: timestamp("last_event_at", {
      withTimezone: true,
      mode: "string",
    }),
    lastError: text("last_error").notNull(),
    isActive: boolean("is_active").notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    linkedAccountId: bigint("linked_account_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    subscriptionId: bigint("subscription_id", { mode: "number" }).notNull(),
    category: varchar({ length: 255 }).notNull(),
    coverUrl: varchar("cover_url", { length: 1000 }).notNull(),
    followersCount: integer("followers_count"),
    followsCount: integer("follows_count"),
    allowAiAutoRespond: boolean("allow_ai_auto_respond").notNull(),
    connectedAt: timestamp("connected_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    disconnectedAt: timestamp("disconnected_at", {
      withTimezone: true,
      mode: "string",
    }),
  },
  (table) => [
    index("social_connected_account_linked_account_id_a6aa2c2c").using(
      "btree",
      table.linkedAccountId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_connected_account_subscription_id_4b981dfd").using(
      "btree",
      table.subscriptionId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.linkedAccountId],
      foreignColumns: [table.id],
      name: "social_connected_acc_linked_account_id_a6aa2c2c_fk_social_co",
    }),
    foreignKey({
      columns: [table.subscriptionId],
      foreignColumns: [socialSubscription.id],
      name: "social_connected_acc_subscription_id_4b981dfd_fk_social_su",
    }),
    unique("uniq_account_channel_external").on(
      table.channelType,
      table.externalId,
      table.subscriptionId,
    ),
    check(
      "social_connected_account_followers_count_check",
      sql`followers_count >= 0`,
    ),
    check(
      "social_connected_account_follows_count_check",
      sql`follows_count >= 0`,
    ),
  ],
);

export const chatCustomer = pgTable(
  "chat_customer",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_customer_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    email: varchar({ length: 254 }).notNull(),
    store: varchar({ length: 255 }),
    customerId: varchar("customer_id", { length: 50 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    acceptsEmailMarketing: boolean("accepts_email_marketing").notNull(),
    acceptsSmsMarketing: boolean("accepts_sms_marketing").notNull(),
    isEmailVerified: boolean("is_email_verified").notNull(),
    metadata: jsonb().notNull(),
    modifiedAt: timestamp("modified_at", {
      withTimezone: true,
      mode: "string",
    }),
    ordersCount: integer("orders_count").notNull(),
    phone: varchar({ length: 20 }).notNull(),
    registeredAt: timestamp("registered_at", {
      withTimezone: true,
      mode: "string",
    }),
    totalSpent: numeric("total_spent", { precision: 12, scale: 4 }).notNull(),
    segment: varchar({ length: 20 }).notNull(),
  },
  (table) => [
    index("chat_customer_phone_aa304e3d").using(
      "btree",
      table.phone.asc().nullsLast().op("text_ops"),
    ),
    index("chat_customer_phone_aa304e3d_like").using(
      "btree",
      table.phone.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    uniqueIndex("unique_customer_email_per_store")
      .using(
        "btree",
        table.store.asc().nullsLast().op("text_ops"),
        table.email.asc().nullsLast().op("text_ops"),
      )
      .where(
        sql`((store IS NOT NULL) AND (NOT (((store)::text = ''::text) AND (store IS NOT NULL))) AND (NOT ((email)::text = ''::text)))`,
      ),
    check("chat_customer_orders_count_check", sql`orders_count >= 0`),
  ],
);

export const storeWorkflowActivity = pgTable(
  "store_workflow_activity",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_workflow_activity_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    kind: varchar({ length: 30 }).notNull(),
    fromValue: varchar("from_value", { length: 30 }).notNull(),
    toValue: varchar("to_value", { length: 30 }).notNull(),
    doneBy: varchar("done_by", { length: 255 }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    settingId: bigint("setting_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("store_workf_setting_86ecb9_idx").using(
      "btree",
      table.settingId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("int8_ops"),
    ),
    index("store_workflow_activity_setting_id_afb6fcde").using(
      "btree",
      table.settingId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.settingId],
      foreignColumns: [storeWorkflowSetting.id],
      name: "store_workflow_activ_setting_id_afb6fcde_fk_store_wor",
    }),
  ],
);

export const socialPost = pgTable(
  "social_post",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_post_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    channelType: varchar("channel_type", { length: 50 }).notNull(),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    content: text().notNull(),
    permalink: varchar({ length: 500 }).notNull(),
    mediaType: varchar("media_type", { length: 50 }).notNull(),
    likeCount: integer("like_count"),
    commentsCount: integer("comments_count").notNull(),
    countsSyncedAt: timestamp("counts_synced_at", {
      withTimezone: true,
      mode: "string",
    }),
    postedAt: timestamp("posted_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    lastActivityAt: timestamp("last_activity_at", {
      withTimezone: true,
      mode: "string",
    }),
    isPublished: boolean("is_published").notNull(),
    isHidden: boolean("is_hidden").notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_post_account_posted").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
      table.postedAt.desc().nullsFirst().op("int8_ops"),
    ),
    index("social_post_account_id_d44f0e06").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "social_post_account_id_d44f0e06_fk_social_connected_account_id",
    }),
    unique("uniq_post_account_external").on(table.externalId, table.accountId),
    check("social_post_comments_count_check", sql`comments_count >= 0`),
    check("social_post_like_count_check", sql`like_count >= 0`),
  ],
);

export const socialPostMedia = pgTable(
  "social_post_media",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_post_media_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    mediaType: varchar("media_type", { length: 50 }).notNull(),
    position: integer().notNull(),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    url: varchar({ length: 2000 }).notNull(),
    thumbnailUrl: varchar("thumbnail_url", { length: 2000 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }),
    width: integer(),
    height: integer(),
    caption: text().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    postId: bigint("post_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("social_post_media_post_id_6cfb9bb3").using(
      "btree",
      table.postId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("uniq_media_post_external")
      .using(
        "btree",
        table.postId.asc().nullsLast().op("int8_ops"),
        table.externalId.asc().nullsLast().op("int8_ops"),
      )
      .where(sql`(NOT ((external_id)::text = ''::text))`),
    foreignKey({
      columns: [table.postId],
      foreignColumns: [socialPost.id],
      name: "social_post_media_post_id_6cfb9bb3_fk_social_post_id",
    }),
    check("social_post_media_height_check", sql`height >= 0`),
    check("social_post_media_position_check", sql`"position" >= 0`),
    check("social_post_media_width_check", sql`width >= 0`),
  ],
);

export const socialUser = pgTable(
  "social_user",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_user_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    username: varchar({ length: 255 }).notNull(),
    profilePictureUrl: varchar("profile_picture_url", {
      length: 1000,
    }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }),
  },
  (table) => [
    index("social_user_account_id_0d28f18e").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_user_customer_id_217b2096").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "social_user_account_id_0d28f18e_fk_social_connected_account_id",
    }),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "social_user_customer_id_217b2096_fk_chat_customer_id",
    }),
    unique("uniq_social_user_account_external").on(
      table.externalId,
      table.accountId,
    ),
  ],
);

export const socialMessage = pgTable(
  "social_message",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_message_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    externalMessageId: varchar("external_message_id", {
      length: 255,
    }).notNull(),
    senderType: varchar("sender_type", { length: 50 }).notNull(),
    messageDirection: varchar("message_direction", { length: 50 }).notNull(),
    messageType: varchar("message_type", { length: 50 }).notNull(),
    content: text().notNull(),
    likeCount: integer("like_count").notNull(),
    isHidden: boolean("is_hidden").notNull(),
    isDeleted: boolean("is_deleted").notNull(),
    externalCreatedAt: timestamp("external_created_at", {
      withTimezone: true,
      mode: "string",
    }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }).notNull(),
    agentId: integer("agent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    parentMessageId: bigint("parent_message_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    postId: bigint("post_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    socialUserId: bigint("social_user_id", { mode: "number" }),
  },
  (table) => [
    index("idx_msg_conversation").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
      table.socialUserId.asc().nullsLast().op("int8_ops"),
      table.externalCreatedAt.desc().nullsFirst().op("int8_ops"),
    ),
    index("idx_msg_post_created").using(
      "btree",
      table.postId.asc().nullsLast().op("int8_ops"),
      table.externalCreatedAt.desc().nullsFirst().op("int8_ops"),
    ),
    index("social_message_account_id_ded70efc").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_message_agent_id_689dee07").using(
      "btree",
      table.agentId.asc().nullsLast().op("int4_ops"),
    ),
    index("social_message_parent_message_id_a4ff1cad").using(
      "btree",
      table.parentMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_message_post_id_d1b8f3a8").using(
      "btree",
      table.postId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_message_social_user_id_668e4b36").using(
      "btree",
      table.socialUserId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("uniq_message_account_external")
      .using(
        "btree",
        table.accountId.asc().nullsLast().op("int8_ops"),
        table.externalMessageId.asc().nullsLast().op("int8_ops"),
      )
      .where(sql`(NOT ((external_message_id)::text = ''::text))`),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "social_message_account_id_ded70efc_fk_social_co",
    }),
    foreignKey({
      columns: [table.parentMessageId],
      foreignColumns: [table.id],
      name: "social_message_parent_message_id_a4ff1cad_fk_social_message_id",
    }),
    foreignKey({
      columns: [table.postId],
      foreignColumns: [socialPost.id],
      name: "social_message_post_id_d1b8f3a8_fk_social_post_id",
    }),
    foreignKey({
      columns: [table.socialUserId],
      foreignColumns: [socialUser.id],
      name: "social_message_social_user_id_668e4b36_fk_social_user_id",
    }),
    check(
      "chk_comment_requires_post",
      sql`(NOT ((message_type)::text = 'comment'::text)) OR (post_id IS NOT NULL)`,
    ),
    check("social_message_like_count_check", sql`like_count >= 0`),
  ],
);

export const socialWebhookEvent = pgTable(
  "social_webhook_event",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_webhook_event_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    channelType: varchar("channel_type", { length: 50 }).notNull(),
    externalEventId: varchar("external_event_id", { length: 255 }).notNull(),
    eventType: varchar("event_type", { length: 50 }).notNull(),
    payload: jsonb().notNull(),
    status: varchar({ length: 50 }).notNull(),
    error: text().notNull(),
    processedAt: timestamp("processed_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }),
  },
  (table) => [
    index("idx_webhook_event_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
      table.createdAt.asc().nullsLast().op("text_ops"),
    ),
    index("social_webhook_event_account_id_619677e6").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "social_webhook_event_account_id_619677e6_fk_social_co",
    }),
    unique("uniq_event_channel_external").on(
      table.channelType,
      table.externalEventId,
    ),
  ],
);

export const socialReaction = pgTable(
  "social_reaction",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_reaction_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    isOwnerReaction: boolean("is_owner_reaction").notNull(),
    reactionType: varchar("reaction_type", { length: 50 }).notNull(),
    emoji: varchar({ length: 16 }).notNull(),
    reactedAt: timestamp("reacted_at", { withTimezone: true, mode: "string" }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    messageId: bigint("message_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    socialUserId: bigint("social_user_id", { mode: "number" }),
  },
  (table) => [
    index("social_reaction_message_id_a402b851").using(
      "btree",
      table.messageId.asc().nullsLast().op("int8_ops"),
    ),
    index("social_reaction_social_user_id_fa2673bb").using(
      "btree",
      table.socialUserId.asc().nullsLast().op("int8_ops"),
    ),
    uniqueIndex("uniq_reaction_message_owner")
      .using("btree", table.messageId.asc().nullsLast().op("int8_ops"))
      .where(sql`is_owner_reaction`),
    uniqueIndex("uniq_reaction_message_user")
      .using(
        "btree",
        table.messageId.asc().nullsLast().op("int8_ops"),
        table.socialUserId.asc().nullsLast().op("int8_ops"),
      )
      .where(sql`(social_user_id IS NOT NULL)`),
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [socialMessage.id],
      name: "social_reaction_message_id_a402b851_fk_social_message_id",
    }),
    foreignKey({
      columns: [table.socialUserId],
      foreignColumns: [socialUser.id],
      name: "social_reaction_social_user_id_fa2673bb_fk_social_user_id",
    }),
    check(
      "chk_reaction_has_reactor",
      sql`(social_user_id IS NOT NULL) OR is_owner_reaction`,
    ),
  ],
);

export const socialCommentAnalysis = pgTable(
  "social_comment_analysis",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_comment_analysis_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    intent: varchar({ length: 50 }).notNull(),
    topics: jsonb().notNull(),
    sentiment: varchar({ length: 50 }).notNull(),
    isSpam: boolean("is_spam").notNull(),
    isCritical: boolean("is_critical").notNull(),
    confidence: doublePrecision(),
    modelUsed: varchar("model_used", { length: 100 }).notNull(),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    messageId: bigint("message_id", { mode: "number" }).notNull(),
    isSarcastic: boolean("is_sarcastic").notNull(),
  },
  (table) => [
    index("idx_analysis_intent").using(
      "btree",
      table.intent.asc().nullsLast().op("text_ops"),
    ),
    index("idx_analysis_sentiment").using(
      "btree",
      table.sentiment.asc().nullsLast().op("text_ops"),
    ),
    index("idx_analysis_topics").using(
      "gin",
      table.topics.asc().nullsLast().op("jsonb_ops"),
    ),
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [socialMessage.id],
      name: "social_comment_analy_message_id_0a865fdb_fk_social_me",
    }),
    unique("social_comment_analysis_message_id_key").on(table.messageId),
  ],
);

export const socialMessageAttachment = pgTable(
  "social_message_attachment",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_message_attachment_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    attachmentType: varchar("attachment_type", { length: 50 }).notNull(),
    position: integer().notNull(),
    url: varchar({ length: 2000 }).notNull(),
    title: varchar({ length: 500 }).notNull(),
    stickerId: varchar("sticker_id", { length: 100 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    messageId: bigint("message_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("social_message_attachment_message_id_0190ed1a").using(
      "btree",
      table.messageId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [socialMessage.id],
      name: "social_message_attac_message_id_0190ed1a_fk_social_me",
    }),
    check("social_message_attachment_position_check", sql`"position" >= 0`),
  ],
);

export const socialCommentDraft = pgTable(
  "social_comment_draft",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_comment_draft_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    actions: jsonb().notNull(),
    responseText: text("response_text").notNull(),
    dmText: text("dm_text").notNull(),
    ruleSource: varchar("rule_source", { length: 100 }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    reviewedAt: timestamp("reviewed_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    messageId: bigint("message_id", { mode: "number" }).notNull(),
    reviewedById: integer("reviewed_by_id"),
  },
  (table) => [
    index("idx_draft_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("social_comment_draft_reviewed_by_id_41baeeea").using(
      "btree",
      table.reviewedById.asc().nullsLast().op("int4_ops"),
    ),
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [socialMessage.id],
      name: "social_comment_draft_message_id_38b423e5_fk_social_message_id",
    }),
    unique("social_comment_draft_message_id_key").on(table.messageId),
  ],
);

export const socialCommentSetting = pgTable(
  "social_comment_setting",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "social_comment_setting_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    ruleType: varchar("rule_type", { length: 20 }).notNull(),
    key: varchar({ length: 50 }).notNull(),
    actions: jsonb().notNull(),
    autonomy: varchar({ length: 20 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("social_comment_setting_account_id_355055a4").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "social_comment_setti_account_id_355055a4_fk_social_co",
    }),
    unique("uniq_comment_setting_account_key").on(
      table.ruleType,
      table.key,
      table.accountId,
    ),
  ],
);

export const emailChannel = pgTable(
  "email_channel",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "email_channel_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    email: varchar({ length: 254 }).notNull(),
    status: varchar({ length: 30 }).notNull(),
    confirmationCode: varchar("confirmation_code", { length: 32 }).notNull(),
    confirmationLink: text("confirmation_link").notNull(),
    confirmationReceivedAt: timestamp("confirmation_received_at", {
      withTimezone: true,
      mode: "string",
    }),
    testToken: varchar("test_token", { length: 32 }).notNull(),
    testSentAt: timestamp("test_sent_at", {
      withTimezone: true,
      mode: "string",
    }),
    verifiedAt: timestamp("verified_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("email_channel_email_b3ecb585_like").using(
      "btree",
      table.email.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "email_channel_store_id_84be025f_fk_store_id",
    }),
    unique("email_channel_email_key").on(table.email),
    unique("email_channel_store_id_key").on(table.storeId),
  ],
);

export const emailTemplate = pgTable(
  "email_template",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "email_template_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 512 }).notNull(),
    channelType: varchar("channel_type", { length: 20 }).notNull(),
    heading: varchar({ length: 255 }).notNull(),
    bodyText: text("body_text").notNull(),
    footerText: varchar("footer_text", { length: 255 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    subject: varchar({ length: 255 }).notNull(),
    preheader: varchar({ length: 255 }).notNull(),
    accentColor: varchar("accent_color", { length: 7 }).notNull(),
    icon: varchar({ length: 16 }).notNull(),
    detailRows: jsonb("detail_rows").notNull(),
    buttonLabel: varchar("button_label", { length: 40 }).notNull(),
    buttonUrl: varchar("button_url", { length: 255 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("email_template_store_id_c9101be2").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_email_template_active").using(
      "btree",
      table.isActive.asc().nullsLast().op("bool_ops"),
      table.updatedAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    index("idx_emailtemplate_store_act").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.isActive.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_emailtemplate_store_upd").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.updatedAt.desc().nullsFirst().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "email_template_store_id_c9101be2_fk_store_id",
    }),
  ],
);

export const campaignSequence = pgTable(
  "campaign_sequence",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "campaign_sequence_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    startTime: time("start_time").notNull(),
    delayValue: integer("delay_value"),
    stepOrder: integer("step_order").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    campaignId: bigint("campaign_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    emailTemplateId: bigint("email_template_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    whatsappTemplateId: bigint("whatsapp_template_id", { mode: "number" }),
    scheduleName: varchar("schedule_name", { length: 255 }).notNull(),
  },
  (table) => [
    index("campaign_sequence_campaign_id_888f18e2").using(
      "btree",
      table.campaignId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_sequence_email_template_id_b08912d0").using(
      "btree",
      table.emailTemplateId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_sequence_whatsapp_template_id_34ad576c").using(
      "btree",
      table.whatsappTemplateId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [campaign.id],
      name: "campaign_sequence_campaign_id_888f18e2_fk_campaign_id",
    }),
    foreignKey({
      columns: [table.emailTemplateId],
      foreignColumns: [emailTemplate.id],
      name: "campaign_sequence_email_template_id_b08912d0_fk_email_tem",
    }),
    foreignKey({
      columns: [table.whatsappTemplateId],
      foreignColumns: [whatsappTemplate.id],
      name: "campaign_sequence_whatsapp_template_id_34ad576c_fk_whatsapp_",
    }),
    unique("uniq_campaign_step_order").on(table.stepOrder, table.campaignId),
    check("campaign_sequence_delay_value_check", sql`delay_value >= 0`),
    check("campaign_sequence_step_order_check", sql`step_order >= 0`),
  ],
);

export const campaignSendLog = pgTable(
  "campaign_send_log",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "campaign_send_log_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    metaTemplateId: varchar("meta_template_id", { length: 64 }).notNull(),
    triggerSource: varchar("trigger_source", { length: 20 }).notNull(),
    eventType: varchar("event_type", { length: 30 }),
    recipientName: varchar("recipient_name", { length: 255 }).notNull(),
    recipientPhone: varchar("recipient_phone", { length: 20 }).notNull(),
    variables: jsonb().notNull(),
    renderedMessage: text("rendered_message").notNull(),
    success: boolean().notNull(),
    error: text().notNull(),
    response: jsonb(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerId: bigint("customer_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    orderId: bigint("order_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }),
    channel: varchar({ length: 20 }).notNull(),
    recipientEmail: varchar("recipient_email", { length: 254 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    emailTemplateId: bigint("email_template_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    templateId: bigint("template_id", { mode: "number" }),
  },
  (table) => [
    index("campaign_send_log_account_id_c492f3b8").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_send_log_customer_id_a5c357bd").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_send_log_email_template_id_4776f2ae").using(
      "btree",
      table.emailTemplateId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_send_log_order_id_04bea1c5").using(
      "btree",
      table.orderId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_send_log_template_id_6fa39a45").using(
      "btree",
      table.templateId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_send_log_ticket_id_e6be29d1").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_send_log_cust_email_tmpl").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
      table.emailTemplateId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_send_log_cust_tmpl").using(
      "btree",
      table.customerId.asc().nullsLast().op("int8_ops"),
      table.templateId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_send_log_template").using(
      "btree",
      table.metaTemplateId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.asc().nullsLast().op("text_ops"),
    ),
    index("idx_send_log_trigger").using(
      "btree",
      table.triggerSource.asc().nullsLast().op("text_ops"),
      table.eventType.asc().nullsLast().op("text_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "campaign_send_log_account_id_c492f3b8_fk_social_co",
    }),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [chatCustomer.id],
      name: "campaign_send_log_customer_id_a5c357bd_fk_chat_customer_id",
    }),
    foreignKey({
      columns: [table.emailTemplateId],
      foreignColumns: [emailTemplate.id],
      name: "campaign_send_log_email_template_id_4776f2ae_fk_email_tem",
    }),
    foreignKey({
      columns: [table.orderId],
      foreignColumns: [chatCustomerorder.id],
      name: "campaign_send_log_order_id_04bea1c5_fk_chat_customerorder_id",
    }),
    foreignKey({
      columns: [table.templateId],
      foreignColumns: [whatsappTemplate.id],
      name: "campaign_send_log_template_id_6fa39a45_fk_whatsapp_template_id",
    }),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "campaign_send_log_ticket_id_e6be29d1_fk_support_ticket_id",
    }),
  ],
);

export const whatsappTemplate = pgTable(
  "whatsapp_template",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "whatsapp_template_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 512 }).notNull(),
    channelType: varchar("channel_type", { length: 20 }).notNull(),
    heading: varchar({ length: 255 }).notNull(),
    bodyText: text("body_text").notNull(),
    footerText: varchar("footer_text", { length: 255 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    metaTemplateId: varchar("meta_template_id", { length: 64 }),
    language: varchar({ length: 35 }).notNull(),
    category: varchar({ length: 50 }).notNull(),
    parameterFormat: varchar("parameter_format", { length: 20 }).notNull(),
    headerFormat: varchar("header_format", { length: 20 }).notNull(),
    headerText: varchar("header_text", { length: 60 }).notNull(),
    buttonType: varchar("button_type", { length: 20 }).notNull(),
    buttonText: varchar("button_text", { length: 25 }).notNull(),
    buttonUrl: varchar("button_url", { length: 2000 }).notNull(),
    buttonPhoneNumber: varchar("button_phone_number", { length: 20 }).notNull(),
    status: varchar({ length: 30 }).notNull(),
    rejectedReason: varchar("rejected_reason", { length: 255 }).notNull(),
    lastSyncedAt: timestamp("last_synced_at", {
      withTimezone: true,
      mode: "string",
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    accountId: bigint("account_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    displayName: varchar("display_name", { length: 512 }).notNull(),
  },
  (table) => [
    index("idx_wa_template_status").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("idx_whatsapptemplate_store_act").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.isActive.asc().nullsLast().op("bool_ops"),
    ),
    index("idx_whatsapptemplate_store_upd").using(
      "btree",
      table.storeId.asc().nullsLast().op("timestamptz_ops"),
      table.updatedAt.desc().nullsFirst().op("timestamptz_ops"),
    ),
    uniqueIndex("uniq_whatsapp_template_account_name_language")
      .using(
        "btree",
        table.accountId.asc().nullsLast().op("text_ops"),
        table.name.asc().nullsLast().op("text_ops"),
        table.language.asc().nullsLast().op("text_ops"),
      )
      .where(sql`(NOT ((status)::text = 'DRAFT'::text))`),
    index("whatsapp_template_account_id_e77ee092").using(
      "btree",
      table.accountId.asc().nullsLast().op("int8_ops"),
    ),
    index("whatsapp_template_meta_template_id_8a233f8e_like").using(
      "btree",
      table.metaTemplateId.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("whatsapp_template_store_id_141d171f").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.accountId],
      foreignColumns: [socialConnectedAccount.id],
      name: "whatsapp_template_account_id_e77ee092_fk_social_co",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "whatsapp_template_store_id_141d171f_fk_store_id",
    }),
    unique("whatsapp_template_meta_template_id_key").on(table.metaTemplateId),
  ],
);

export const segments = pgTable(
  "segments",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "segments_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    timePeriod: integer("time_period").notNull(),
    minPrice: numeric("min_price", { precision: 12, scale: 2 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    categoryId: bigint("category_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_segment_detail_range").using(
      "btree",
      table.categoryId.asc().nullsLast().op("int4_ops"),
      table.timePeriod.asc().nullsLast().op("int8_ops"),
      table.minPrice.asc().nullsLast().op("numeric_ops"),
    ),
    index("idx_segment_detail_store").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("segments_category_id_bbd8a55b").using(
      "btree",
      table.categoryId.asc().nullsLast().op("int8_ops"),
    ),
    index("segments_store_id_883580b3").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [segmentsCategory.id],
      name: "segments_category_id_bbd8a55b_fk_segments_category_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "segments_store_id_883580b3_fk_store_id",
    }),
    unique("uniq_segment_store_name").on(table.name, table.storeId),
    check("segments_time_period_check", sql`time_period >= 0`),
  ],
);

export const campaign = pgTable(
  "campaign",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "campaign_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 255 }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    isActive: boolean("is_active").notNull(),
    startTime: time("start_time").notNull(),
    continuousEntry: boolean("continuous_entry").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    segmentId: bigint("segment_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("campaign_segment_id_ae1b38ee").using(
      "btree",
      table.segmentId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_store_id_fa0bc8bb").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_campaign_active").using(
      "btree",
      table.isActive.asc().nullsLast().op("bool_ops"),
    ),
    index("idx_campaign_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("idx_campaign_store").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.segmentId],
      foreignColumns: [segments.id],
      name: "campaign_segment_id_ae1b38ee_fk_segments_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "campaign_store_id_fa0bc8bb_fk_store_id",
    }),
    unique("uniq_campaign_store_name").on(table.name, table.storeId),
  ],
);

export const templateAttachment = pgTable(
  "template_attachment",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "template_attachment_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    file: varchar({ length: 255 }),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileType: varchar("file_type", { length: 100 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    fileSize: bigint("file_size", { mode: "number" }),
    headerHandle: text("header_handle").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    templateId: bigint("template_id", { mode: "number" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.templateId],
      foreignColumns: [whatsappTemplate.id],
      name: "template_attachment_template_id_2986255b_fk_whatsapp_",
    }),
    unique("template_attachment_template_id_key").on(table.templateId),
    check("template_attachment_file_size_check", sql`file_size >= 0`),
  ],
);

export const campaignStepRun = pgTable(
  "campaign_step_run",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "campaign_step_run_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    jobId: uuid("job_id").notNull(),
    runAt: timestamp("run_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    campaignId: bigint("campaign_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sequenceStepId: bigint("sequence_step_id", { mode: "number" }).notNull(),
    runDate: date("run_date").notNull(),
  },
  (table) => [
    index("campaign_step_run_campaign_id_d7d63c67").using(
      "btree",
      table.campaignId.asc().nullsLast().op("int8_ops"),
    ),
    index("campaign_step_run_sequence_step_id_f61a1032").using(
      "btree",
      table.sequenceStepId.asc().nullsLast().op("int8_ops"),
    ),
    index("idx_step_run_status_time").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
      table.runAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [campaign.id],
      name: "campaign_step_run_campaign_id_d7d63c67_fk_campaign_id",
    }),
    foreignKey({
      columns: [table.sequenceStepId],
      foreignColumns: [campaignSequence.id],
      name: "campaign_step_run_sequence_step_id_f61a1032_fk_campaign_",
    }),
    unique("campaign_step_run_job_id_key").on(table.jobId),
    unique("uniq_campaign_step_day_run").on(
      table.campaignId,
      table.sequenceStepId,
      table.runDate,
    ),
  ],
);

export const category = pgTable(
  "category",
  {
    id: uuid().primaryKey().notNull(),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    parentId: uuid("parent_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("category_parent_id_6d39ea7f").using(
      "btree",
      table.parentId.asc().nullsLast().op("uuid_ops"),
    ),
    index("category_store_i_103f98_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.name.asc().nullsLast().op("int8_ops"),
    ),
    index("category_store_id_51ef8497").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "category_parent_id_6d39ea7f_fk_category_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "category_store_id_51ef8497_fk_store_id",
    }),
    unique("unique_store_category_id").on(table.externalId, table.storeId),
  ],
);

export const collection = pgTable(
  "collection",
  {
    id: uuid().primaryKey().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    externalId: bigint("external_id", { mode: "number" }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("collection_store_i_59586d_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.name.asc().nullsLast().op("text_ops"),
    ),
    index("collection_store_id_73e2d420").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "collection_store_id_73e2d420_fk_store_id",
    }),
    unique("unique_store_collection_id").on(table.externalId, table.storeId),
    check("collection_external_id_check", sql`external_id >= 0`),
  ],
);

export const product = pgTable(
  "product",
  {
    id: uuid().primaryKey().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    externalId: bigint("external_id", { mode: "number" }).notNull(),
    name: varchar({ length: 500 }).notNull(),
    vendor: varchar({ length: 255 }).notNull(),
    productType: varchar("product_type", { length: 255 }).notNull(),
    url: varchar({ length: 2000 }).notNull(),
    externalCreatedAt: timestamp("external_created_at", {
      withTimezone: true,
      mode: "string",
    }),
    externalUpdatedAt: timestamp("external_updated_at", {
      withTimezone: true,
      mode: "string",
    }),
    tags: jsonb().notNull(),
    price: numeric({ precision: 12, scale: 2 }),
    salePrice: numeric("sale_price", { precision: 12, scale: 2 }),
    shortDescription: text("short_description").notNull(),
    description: text().notNull(),
    images: jsonb().notNull(),
    inStock: boolean("in_stock").notNull(),
    options: jsonb().notNull(),
    metadata: jsonb().notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    indexedAt: timestamp("indexed_at", { withTimezone: true, mode: "string" }),
    embeddingHash: varchar("embedding_hash", { length: 64 }).notNull(),
    embeddingSize: integer("embedding_size").notNull(),
    ratingAvg: numeric("rating_avg", { precision: 4, scale: 2 }).notNull(),
    ratingCount: integer("rating_count").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("product_store_i_b3e921_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("bool_ops"),
      table.inStock.asc().nullsLast().op("int8_ops"),
    ),
    index("product_store_i_f66c72_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("text_ops"),
      table.productType.asc().nullsLast().op("text_ops"),
    ),
    index("product_store_id_d19046a8").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "product_store_id_d19046a8_fk_store_id",
    }),
    unique("unique_store_product").on(table.externalId, table.storeId),
    check("product_embedding_size_check", sql`embedding_size >= 0`),
    check("product_external_id_check", sql`external_id >= 0`),
  ],
);

export const productSyncJob = pgTable(
  "product_sync_job",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "product_sync_job_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    trigger: varchar({ length: 20 }).notNull(),
    syncType: varchar("sync_type", { length: 20 }).notNull(),
    syncOperation: varchar("sync_operation", { length: 20 }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    productExternalId: bigint("product_external_id", { mode: "number" }),
    syncTotal: integer("sync_total").notNull(),
    syncProcessed: integer("sync_processed").notNull(),
    syncSucceeded: integer("sync_succeeded").notNull(),
    syncFailed: integer("sync_failed").notNull(),
    indexTotal: integer("index_total").notNull(),
    indexProcessed: integer("index_processed").notNull(),
    indexSucceeded: integer("index_succeeded").notNull(),
    indexFailed: integer("index_failed").notNull(),
    errorMessage: text("error_message"),
    metadata: jsonb().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("product_sync_job_store_id_a907a8b4").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("product_sync_store_created_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("product_sync_store_status_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.status.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "product_sync_job_store_id_a907a8b4_fk_store_id",
    }),
    check("product_sync_job_index_failed_check", sql`index_failed >= 0`),
    check("product_sync_job_index_processed_check", sql`index_processed >= 0`),
    check("product_sync_job_index_succeeded_check", sql`index_succeeded >= 0`),
    check("product_sync_job_index_total_check", sql`index_total >= 0`),
    check(
      "product_sync_job_product_external_id_check",
      sql`product_external_id >= 0`,
    ),
    check("product_sync_job_sync_failed_check", sql`sync_failed >= 0`),
    check("product_sync_job_sync_processed_check", sql`sync_processed >= 0`),
    check("product_sync_job_sync_succeeded_check", sql`sync_succeeded >= 0`),
    check("product_sync_job_sync_total_check", sql`sync_total >= 0`),
  ],
);

export const productVariant = pgTable(
  "product_variant",
  {
    id: uuid().primaryKey().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    externalId: bigint("external_id", { mode: "number" }).notNull(),
    sku: varchar({ length: 255 }).notNull(),
    barcode: varchar({ length: 255 }).notNull(),
    name: varchar({ length: 500 }).notNull(),
    price: numeric({ precision: 12, scale: 2 }),
    salePrice: numeric("sale_price", { precision: 12, scale: 2 }),
    stockQuantity: integer("stock_quantity"),
    isDefault: boolean("is_default").notNull(),
    options: jsonb().notNull(),
    weight: numeric({ precision: 12, scale: 3 }),
    weightUnit: varchar("weight_unit", { length: 10 }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    productId: uuid("product_id").notNull(),
  },
  (table) => [
    index("product_var_product_8c10dc_idx").using(
      "btree",
      table.productId.asc().nullsLast().op("bool_ops"),
      table.isDefault.asc().nullsLast().op("uuid_ops"),
    ),
    index("product_var_product_f4e945_idx").using(
      "btree",
      table.productId.asc().nullsLast().op("uuid_ops"),
      table.sku.asc().nullsLast().op("uuid_ops"),
    ),
    index("product_variant_product_id_31eca93d").using(
      "btree",
      table.productId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [product.id],
      name: "product_variant_product_id_31eca93d_fk_product_id",
    }),
    unique("unique_product_variant").on(table.externalId, table.productId),
    check("product_variant_external_id_check", sql`external_id >= 0`),
  ],
);

export const productCategories = pgTable(
  "product_categories",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "product_categories_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    productId: uuid("product_id").notNull(),
    categoryId: uuid("category_id").notNull(),
  },
  (table) => [
    index("product_categories_category_id_127e9bb3").using(
      "btree",
      table.categoryId.asc().nullsLast().op("uuid_ops"),
    ),
    index("product_categories_product_id_8862397f").using(
      "btree",
      table.productId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [category.id],
      name: "product_categories_category_id_127e9bb3_fk_category_id",
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [product.id],
      name: "product_categories_product_id_8862397f_fk_product_id",
    }),
    unique("product_categories_product_id_category_id_7f37747d_uniq").on(
      table.productId,
      table.categoryId,
    ),
  ],
);

export const productCollections = pgTable(
  "product_collections",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "product_collections_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    productId: uuid("product_id").notNull(),
    collectionId: uuid("collection_id").notNull(),
  },
  (table) => [
    index("product_collections_collection_id_14d63e2c").using(
      "btree",
      table.collectionId.asc().nullsLast().op("uuid_ops"),
    ),
    index("product_collections_product_id_44247de1").using(
      "btree",
      table.productId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.collectionId],
      foreignColumns: [collection.id],
      name: "product_collections_collection_id_14d63e2c_fk_collection_id",
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [product.id],
      name: "product_collections_product_id_44247de1_fk_product_id",
    }),
    unique("product_collections_product_id_collection_id_2a34cfcf_uniq").on(
      table.productId,
      table.collectionId,
    ),
  ],
);

export const knowledgeCategory = pgTable(
  "knowledge_category",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_category_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    slug: varchar({ length: 100 }).notNull(),
    description: text().notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    index("knowledge_category_name_01d33948_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("knowledge_category_slug_9e482337_like").using(
      "btree",
      table.slug.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("knowledge_category_name_key").on(table.name),
    unique("knowledge_category_slug_key").on(table.slug),
  ],
);

export const knowledgeItem = pgTable(
  "knowledge_item",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_item_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    type: varchar({ length: 20 }).notNull(),
    source: varchar({ length: 20 }).notNull(),
    title: varchar({ length: 255 }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    aiScope: jsonb("ai_scope").notNull(),
    tags: jsonb().notNull(),
    file: varchar({ length: 100 }),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileType: varchar("file_type", { length: 100 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    fileSize: bigint("file_size", { mode: "number" }),
    url: varchar({ length: 2048 }).notNull(),
    content: text().notNull(),
    question: text().notNull(),
    answer: text().notNull(),
    contentHash: varchar("content_hash", { length: 128 }).notNull(),
    embeddingVersion: varchar("embedding_version", { length: 100 }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    embeddingSize: bigint("embedding_size", { mode: "number" }).notNull(),
    indexedAt: timestamp("indexed_at", { withTimezone: true, mode: "string" }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    errorMessage: text("error_message"),
    fileHash: varchar("file_hash", { length: 64 }).notNull(),
    createdById: integer("created_by_id"),
    updatedById: integer("updated_by_id"),
    failureReason: varchar("failure_reason", { length: 30 }).notNull(),
  },
  (table) => [
    index("knowledge_i_store_i_531098_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.type.asc().nullsLast().op("text_ops"),
    ),
    index("knowledge_i_store_i_918983_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("text_ops"),
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("knowledge_item_content_hash_8deafb6d").using(
      "btree",
      table.contentHash.asc().nullsLast().op("text_ops"),
    ),
    index("knowledge_item_content_hash_8deafb6d_like").using(
      "btree",
      table.contentHash.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    index("knowledge_item_created_by_id_0539755d").using(
      "btree",
      table.createdById.asc().nullsLast().op("int4_ops"),
    ),
    index("knowledge_item_store_id_8ac4bb12").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("knowledge_item_updated_by_id_da8da323").using(
      "btree",
      table.updatedById.asc().nullsLast().op("int4_ops"),
    ),
    uniqueIndex("unique_faq_question_per_store")
      .using("btree", sql`lower(question)`, sql`store_id`)
      .where(
        sql`(((source)::text = 'faq'::text) AND (NOT (question = ''::text)))`,
      ),
    uniqueIndex("unique_file_per_store")
      .using(
        "btree",
        table.storeId.asc().nullsLast().op("int8_ops"),
        table.fileHash.asc().nullsLast().op("int8_ops"),
      )
      .where(
        sql`(((source)::text = 'file'::text) AND (NOT ((file_hash)::text = ''::text)))`,
      ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "knowledge_item_store_id_8ac4bb12_fk_store_id",
    }),
    check("knowledge_item_embedding_size_check", sql`embedding_size >= 0`),
    check("knowledge_item_file_size_check", sql`file_size >= 0`),
  ],
);

export const knowledgeItemCategories = pgTable(
  "knowledge_item_categories",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_item_categories_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    knowledgeitemId: bigint("knowledgeitem_id", { mode: "number" }).notNull(),
    categoryId: uuid("category_id").notNull(),
  },
  (table) => [
    index("knowledge_item_categories_category_id_dfebc1be").using(
      "btree",
      table.categoryId.asc().nullsLast().op("uuid_ops"),
    ),
    index("knowledge_item_categories_knowledgeitem_id_b0a8e4cd").using(
      "btree",
      table.knowledgeitemId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.knowledgeitemId],
      foreignColumns: [knowledgeItem.id],
      name: "knowledge_item_categ_knowledgeitem_id_b0a8e4cd_fk_knowledge",
    }),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [category.id],
      name: "knowledge_item_categories_category_id_dfebc1be_fk_category_id",
    }),
    unique(
      "knowledge_item_categorie_knowledgeitem_id_categor_6eba016d_uniq",
    ).on(table.knowledgeitemId, table.categoryId),
  ],
);

export const knowledgeItemCollections = pgTable(
  "knowledge_item_collections",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_item_collections_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    knowledgeitemId: bigint("knowledgeitem_id", { mode: "number" }).notNull(),
    collectionId: uuid("collection_id").notNull(),
  },
  (table) => [
    index("knowledge_item_collections_collection_id_a4adccdc").using(
      "btree",
      table.collectionId.asc().nullsLast().op("uuid_ops"),
    ),
    index("knowledge_item_collections_knowledgeitem_id_1194aeb1").using(
      "btree",
      table.knowledgeitemId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.collectionId],
      foreignColumns: [collection.id],
      name: "knowledge_item_colle_collection_id_a4adccdc_fk_collectio",
    }),
    foreignKey({
      columns: [table.knowledgeitemId],
      foreignColumns: [knowledgeItem.id],
      name: "knowledge_item_colle_knowledgeitem_id_1194aeb1_fk_knowledge",
    }),
    unique(
      "knowledge_item_collectio_knowledgeitem_id_collect_f9ac2f4b_uniq",
    ).on(table.knowledgeitemId, table.collectionId),
  ],
);

export const knowledgeItemProducts = pgTable(
  "knowledge_item_products",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_item_products_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    knowledgeitemId: bigint("knowledgeitem_id", { mode: "number" }).notNull(),
    productId: uuid("product_id").notNull(),
  },
  (table) => [
    index("knowledge_item_products_knowledgeitem_id_f4437cdd").using(
      "btree",
      table.knowledgeitemId.asc().nullsLast().op("int8_ops"),
    ),
    index("knowledge_item_products_product_id_af9430a8").using(
      "btree",
      table.productId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.knowledgeitemId],
      foreignColumns: [knowledgeItem.id],
      name: "knowledge_item_produ_knowledgeitem_id_f4437cdd_fk_knowledge",
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [product.id],
      name: "knowledge_item_products_product_id_af9430a8_fk_product_id",
    }),
    unique("knowledge_item_products_knowledgeitem_id_product_da18563e_uniq").on(
      table.knowledgeitemId,
      table.productId,
    ),
  ],
);

export const supportConfiguration = pgTable(
  "support_configuration",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_configuration_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    routingEnabled: boolean("routing_enabled").notNull(),
    maxConcurrentChats: smallint("max_concurrent_chats").notNull(),
    requireAcceptance: boolean("require_acceptance").notNull(),
    offerTimeoutMinutes: integer("offer_timeout_minutes").notNull(),
    alertSupervisors: boolean("alert_supervisors").notNull(),
    escalationSlaMinutes: integer("escalation_sla_minutes").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    autoCloseSlaHours: integer("auto_close_sla_hours").notNull(),
    reopenSlaHours: integer("reopen_sla_hours").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "support_configuration_store_id_1c56b538_fk_store_id",
    }),
    unique("support_configuration_store_id_key").on(table.storeId),
    check(
      "support_configuration_auto_close_sla_hours_check",
      sql`auto_close_sla_hours >= 0`,
    ),
    check(
      "support_configuration_escalation_sla_minutes_check",
      sql`escalation_sla_minutes >= 0`,
    ),
    check(
      "support_configuration_max_concurrent_chats_check",
      sql`max_concurrent_chats >= 0`,
    ),
    check(
      "support_configuration_offer_timeout_minutes_check",
      sql`offer_timeout_minutes >= 0`,
    ),
    check(
      "support_configuration_reopen_sla_hours_check",
      sql`reopen_sla_hours >= 0`,
    ),
  ],
);

export const chatThreadAssignment = pgTable(
  "chat_thread_assignment",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_thread_assignment_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    action: varchar({ length: 20 }).notNull(),
    metadata: jsonb().notNull(),
    assignedAt: timestamp("assigned_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    afterMessageId: bigint("after_message_id", { mode: "number" }),
    assignedById: integer("assigned_by_id"),
    fromAgentId: integer("from_agent_id"),
    threadId: uuid("thread_id").notNull(),
    toAgentId: integer("to_agent_id"),
  },
  (table) => [
    index("chat_thread_assignment_after_message_id_9dbc06a1").using(
      "btree",
      table.afterMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_thread_assignment_assigned_by_id_fd34d330").using(
      "btree",
      table.assignedById.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_thread_assignment_from_agent_id_b0a9f033").using(
      "btree",
      table.fromAgentId.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_thread_assignment_thread_id_a2e79f57").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    index("chat_thread_assignment_to_agent_id_2c50d010").using(
      "btree",
      table.toAgentId.asc().nullsLast().op("int4_ops"),
    ),
    index("chat_thread_thread__d36e15_idx").using(
      "btree",
      table.threadId.asc().nullsLast().op("timestamptz_ops"),
      table.assignedAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    foreignKey({
      columns: [table.afterMessageId],
      foreignColumns: [chatHistory.id],
      name: "chat_thread_assignme_after_message_id_9dbc06a1_fk_chat_hist",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "chat_thread_assignment_thread_id_a2e79f57_fk_chat_thread_id",
    }),
  ],
);

export const chatThreadOrders = pgTable(
  "chat_thread_orders",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "chat_thread_orders_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    threadId: uuid("thread_id").notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    customerorderId: bigint("customerorder_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("chat_thread_orders_customerorder_id_c667a02b").using(
      "btree",
      table.customerorderId.asc().nullsLast().op("int8_ops"),
    ),
    index("chat_thread_orders_thread_id_86ccfb33").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.customerorderId],
      foreignColumns: [chatCustomerorder.id],
      name: "chat_thread_orders_customerorder_id_c667a02b_fk_chat_cust",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "chat_thread_orders_thread_id_86ccfb33_fk_chat_thread_id",
    }),
    unique("chat_thread_orders_thread_id_customerorder_id_1cf4eb8b_uniq").on(
      table.threadId,
      table.customerorderId,
    ),
  ],
);

export const notification = pgTable(
  "notification",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "notification_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    notificationType: varchar("notification_type", { length: 30 }).notNull(),
    title: varchar({ length: 255 }).notNull(),
    message: text().notNull(),
    isRead: boolean("is_read").notNull(),
    readAt: timestamp("read_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    recipientId: integer("recipient_id").notNull(),
    threadId: uuid("thread_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("notificatio_recipie_d6408e_idx").using(
      "btree",
      table.recipientId.asc().nullsLast().op("bool_ops"),
      table.storeId.asc().nullsLast().op("int4_ops"),
      table.isRead.asc().nullsLast().op("bool_ops"),
      table.createdAt.desc().nullsFirst().op("int4_ops"),
    ),
    index("notification_recipient_id_305d14d6").using(
      "btree",
      table.recipientId.asc().nullsLast().op("int4_ops"),
    ),
    index("notification_store_id_ee564644").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("notification_thread_id_4e137ed7").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    index("notification_ticket_id_b13d5a99").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "notification_store_id_ee564644_fk_store_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "notification_thread_id_4e137ed7_fk_chat_thread_id",
    }),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "notification_ticket_id_b13d5a99_fk_support_ticket_id",
    }),
    check(
      "notification_ticket_xor_thread",
      sql`((thread_id IS NULL) AND (ticket_id IS NOT NULL)) OR ((thread_id IS NOT NULL) AND (ticket_id IS NULL))`,
    ),
  ],
);

export const knowledgeItemKnowledgeCategories = pgTable(
  "knowledge_item_knowledge_categories",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_item_knowledge_categories_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    knowledgeitemId: bigint("knowledgeitem_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    knowledgecategoryId: bigint("knowledgecategory_id", {
      mode: "number",
    }).notNull(),
  },
  (table) => [
    index("knowledge_item_knowledge_c_knowledgecategory_id_eb4f2700").using(
      "btree",
      table.knowledgecategoryId.asc().nullsLast().op("int8_ops"),
    ),
    index(
      "knowledge_item_knowledge_categories_knowledgeitem_id_0f46ee6b",
    ).using("btree", table.knowledgeitemId.asc().nullsLast().op("int8_ops")),
    foreignKey({
      columns: [table.knowledgecategoryId],
      foreignColumns: [knowledgeCategory.id],
      name: "knowledge_item_knowl_knowledgecategory_id_eb4f2700_fk_knowledge",
    }),
    foreignKey({
      columns: [table.knowledgeitemId],
      foreignColumns: [knowledgeItem.id],
      name: "knowledge_item_knowl_knowledgeitem_id_0f46ee6b_fk_knowledge",
    }),
    unique(
      "knowledge_item_knowledge_knowledgeitem_id_knowled_037353da_uniq",
    ).on(table.knowledgeitemId, table.knowledgecategoryId),
  ],
);

export const workflow = pgTable(
  "workflow",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "workflow_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    code: varchar({ length: 100 }).notNull(),
    name: varchar({ length: 100 }).notNull(),
    description: varchar({ length: 255 }).notNull(),
    icon: varchar({ length: 100 }),
    isActive: boolean("is_active").notNull(),
    canDisable: boolean("can_disable").notNull(),
    defaultEnabled: boolean("default_enabled").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    kbSupported: boolean("kb_supported").notNull(),
    magentoSupported: boolean("magento_supported").notNull(),
    order: integer().notNull(),
    shopifySupported: boolean("shopify_supported").notNull(),
    tags: jsonb().notNull(),
    agent: varchar({ length: 20 }).notNull(),
    policy: jsonb().notNull(),
  },
  (table) => [
    index("workflow_code_5b27f6cd_like").using(
      "btree",
      table.code.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("workflow_code_key").on(table.code),
    check("workflow_order_check", sql`"order" >= 0`),
  ],
);

export const workflowDependsOn = pgTable(
  "workflow_depends_on",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "workflow_depends_on_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    fromWorkflowId: bigint("from_workflow_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    toWorkflowId: bigint("to_workflow_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("workflow_depends_on_from_workflow_id_c473c95e").using(
      "btree",
      table.fromWorkflowId.asc().nullsLast().op("int8_ops"),
    ),
    index("workflow_depends_on_to_workflow_id_e3b4f941").using(
      "btree",
      table.toWorkflowId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.fromWorkflowId],
      foreignColumns: [workflow.id],
      name: "workflow_depends_on_from_workflow_id_c473c95e_fk_workflow_id",
    }),
    foreignKey({
      columns: [table.toWorkflowId],
      foreignColumns: [workflow.id],
      name: "workflow_depends_on_to_workflow_id_e3b4f941_fk_workflow_id",
    }),
    unique("workflow_depends_on_from_workflow_id_to_work_130958c6_uniq").on(
      table.fromWorkflowId,
      table.toWorkflowId,
    ),
  ],
);

export const predefinedTag = pgTable(
  "predefined_tag",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "predefined_tag_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    name: varchar({ length: 100 }).notNull(),
    description: text().notNull(),
    color: varchar({ length: 7 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    index("predefined_tag_name_6ce5a47e_like").using(
      "btree",
      table.name.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    unique("predefined_tag_name_key").on(table.name),
  ],
);

export const aiInsightsTicketTags = pgTable(
  "ai_insights_ticket_tags",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "ai_insights_ticket_tags_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    aiinsightsId: bigint("aiinsights_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    tickettagId: bigint("tickettag_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("ai_insights_ticket_tags_aiinsights_id_e2496b07").using(
      "btree",
      table.aiinsightsId.asc().nullsLast().op("int8_ops"),
    ),
    index("ai_insights_ticket_tags_tickettag_id_fe70f093").using(
      "btree",
      table.tickettagId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.aiinsightsId],
      foreignColumns: [aiInsights.id],
      name: "ai_insights_ticket_t_aiinsights_id_e2496b07_fk_ai_insigh",
    }),
    foreignKey({
      columns: [table.tickettagId],
      foreignColumns: [ticketTag.id],
      name: "ai_insights_ticket_tags_tickettag_id_fe70f093_fk_ticket_tag_id",
    }),
    unique("ai_insights_ticket_tags_aiinsights_id_tickettag__3de8b2a1_uniq").on(
      table.aiinsightsId,
      table.tickettagId,
    ),
  ],
);

export const storeWorkflowSetting = pgTable(
  "store_workflow_setting",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "store_workflow_setting_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    isEnabled: boolean("is_enabled").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    workflowId: bigint("workflow_id", { mode: "number" }).notNull(),
    policy: jsonb(),
    policyLastVersion: integer("policy_last_version").notNull(),
    policyPublishedAt: timestamp("policy_published_at", {
      withTimezone: true,
      mode: "string",
    }),
    policyPublishedBy: varchar("policy_published_by", {
      length: 255,
    }).notNull(),
    policyText: text("policy_text").notNull(),
    policyVersion: integer("policy_version").notNull(),
  },
  (table) => [
    index("store_workflow_setting_store_id_3f4c9361").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("store_workflow_setting_workflow_id_69fd5b6b").using(
      "btree",
      table.workflowId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "store_workflow_setting_store_id_3f4c9361_fk_store_id",
    }),
    unique("unique_store_workflow_setting").on(table.storeId, table.workflowId),
    check(
      "store_workflow_setting_policy_last_version_check",
      sql`policy_last_version >= 0`,
    ),
    check(
      "store_workflow_setting_policy_version_check",
      sql`policy_version >= 0`,
    ),
  ],
);

export const supportTicketChangeAudit = pgTable(
  "support_ticket_change_audit",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "support_ticket_change_audit_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    kind: varchar({ length: 30 }).notNull(),
    fromValue: varchar("from_value", { length: 255 }),
    toValue: varchar("to_value", { length: 255 }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    changedById: integer("changed_by_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("support_tic_ticket__b04c30_idx").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
      table.createdAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("support_ticket_change_audit_changed_by_id_a8478912").using(
      "btree",
      table.changedById.asc().nullsLast().op("int4_ops"),
    ),
    index("support_ticket_change_audit_ticket_id_026da5ca").using(
      "btree",
      table.ticketId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.ticketId],
      foreignColumns: [supportTicket.id],
      name: "support_ticket_chang_ticket_id_026da5ca_fk_support_t",
    }),
  ],
);

export const knowledgeTestQuestion = pgTable(
  "knowledge_test_question",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_test_question_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    question: varchar({ length: 500 }).notNull(),
    isActive: boolean("is_active").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    categoryId: bigint("category_id", { mode: "number" }),
  },
  (table) => [
    index("knowledge_test_question_category_id_61e14412").using(
      "btree",
      table.categoryId.asc().nullsLast().op("int8_ops"),
    ),
    index("knowledge_test_question_question_d50ebe63_like").using(
      "btree",
      table.question.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [knowledgeCategory.id],
      name: "knowledge_test_quest_category_id_61e14412_fk_knowledge",
    }),
    unique("knowledge_test_question_question_key").on(table.question),
  ],
);

export const knowledgeStoreTestQuestion = pgTable(
  "knowledge_store_test_question",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "knowledge_store_test_question_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    status: varchar({ length: 20 }),
    confidence: doublePrecision(),
    lastAskedAt: timestamp("last_asked_at", {
      withTimezone: true,
      mode: "string",
    }),
    feedback: varchar({ length: 10 }),
    metadata: jsonb().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    testQuestionId: bigint("test_question_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("knowledge_s_store_i_1208ed_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("knowledge_store_test_question_store_id_b56e4d63").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("knowledge_store_test_question_test_question_id_a4dee31b").using(
      "btree",
      table.testQuestionId.asc().nullsLast().op("int8_ops"),
    ),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "knowledge_store_test_question_store_id_b56e4d63_fk_store_id",
    }),
    foreignKey({
      columns: [table.testQuestionId],
      foreignColumns: [knowledgeTestQuestion.id],
      name: "knowledge_store_test_test_question_id_a4dee31b_fk_knowledge",
    }),
    unique("unique_test_question_per_store").on(
      table.storeId,
      table.testQuestionId,
    ),
  ],
);

export const threadResolution = pgTable(
  "thread_resolution",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "thread_resolution_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    query: text().notNull(),
    resolutionType: varchar("resolution_type", { length: 100 }).notNull(),
    outcome: varchar({ length: 20 }).notNull(),
    status: varchar({ length: 20 }).notNull(),
    resolvedBy: varchar("resolved_by", { length: 10 }).notNull(),
    customerTurns: smallint("customer_turns").notNull(),
    reason: text().notNull(),
    confidence: doublePrecision().notNull(),
    resolvedAt: timestamp("resolved_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    answerMessageId: bigint("answer_message_id", { mode: "number" }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    firstMessageId: bigint("first_message_id", { mode: "number" }).notNull(),
    resolvedByUserId: integer("resolved_by_user_id"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    storeId: bigint("store_id", { mode: "number" }),
    threadId: uuid("thread_id").notNull(),
  },
  (table) => [
    index("thread_reso_store_i_722a73_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.resolvedBy.asc().nullsLast().op("text_ops"),
      table.status.asc().nullsLast().op("text_ops"),
    ),
    index("thread_reso_store_i_bae0f6_idx").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
      table.resolvedAt.asc().nullsLast().op("timestamptz_ops"),
    ),
    index("thread_resolution_answer_message_id_fe2b28e0").using(
      "btree",
      table.answerMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("thread_resolution_first_message_id_8b3b4d02").using(
      "btree",
      table.firstMessageId.asc().nullsLast().op("int8_ops"),
    ),
    index("thread_resolution_resolved_by_user_id_a90147a2").using(
      "btree",
      table.resolvedByUserId.asc().nullsLast().op("int4_ops"),
    ),
    index("thread_resolution_store_id_48c07276").using(
      "btree",
      table.storeId.asc().nullsLast().op("int8_ops"),
    ),
    index("thread_resolution_thread_id_01560159").using(
      "btree",
      table.threadId.asc().nullsLast().op("uuid_ops"),
    ),
    foreignKey({
      columns: [table.answerMessageId],
      foreignColumns: [chatHistory.id],
      name: "thread_resolution_answer_message_id_fe2b28e0_fk_chat_history_id",
    }),
    foreignKey({
      columns: [table.firstMessageId],
      foreignColumns: [chatHistory.id],
      name: "thread_resolution_first_message_id_8b3b4d02_fk_chat_history_id",
    }),
    foreignKey({
      columns: [table.storeId],
      foreignColumns: [store.id],
      name: "thread_resolution_store_id_48c07276_fk_store_id",
    }),
    foreignKey({
      columns: [table.threadId],
      foreignColumns: [chatThread.id],
      name: "thread_resolution_thread_id_01560159_fk_chat_thread_id",
    }),
    unique("unique_thread_resolution_start").on(
      table.firstMessageId,
      table.threadId,
    ),
    check("thread_resolution_customer_turns_check", sql`customer_turns >= 0`),
  ],
);

export const shopifyPendingInstall = pgTable(
  "shopify_pending_install",
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
      name: "shopify_pending_install_id_seq",
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    shop: varchar({ length: 255 }).notNull(),
    access: text().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    companyId: bigint("company_id", { mode: "number" }).notNull(),
  },
  (table) => [
    index("shopify_pending_install_company_id_bc06997d").using(
      "btree",
      table.companyId.asc().nullsLast().op("int8_ops"),
    ),
    index("shopify_pending_install_shop_48a8ed8c_like").using(
      "btree",
      table.shop.asc().nullsLast().op("varchar_pattern_ops"),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [company.id],
      name: "shopify_pending_install_company_id_bc06997d_fk_company_id",
    }),
    unique("shopify_pending_install_shop_key").on(table.shop),
  ],
);
