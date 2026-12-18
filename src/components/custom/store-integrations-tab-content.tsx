"use client";

import {
  FetchIntegrations,
  FetchStoreIntegrations,
  type ConnectedStoreIntegration,
  type Integration,
} from "@/redux/api-slice/integrations-slice";
import {
  IconArrowRight,
  IconCheck,
  IconPlayerPause,
  IconPlugConnected,
} from "@tabler/icons-react";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { cn } from "@/lib/utils";
import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "../ui/badge";
import { LoadingState } from "@/components/custom/loading-state";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

// Bundled logos, keyed by slug. A logo uploaded in the admin takes precedence.
export const PLATFORM_LOGOS: Record<string, string> = {
  freshdesk: "/integrations/freshdesk.png",
  gorgias: "/integrations/gorgias.png",
  intercom: "/integrations/intercom.png",
  zendesk: "/integrations/zendesk.jpg",
};

// Integrations merchants can see. Add a platform's slug here once its ticket
// sync is ready.
const RELEASED_INTEGRATIONS = new Set(["freshdesk"]);

/** Whether an integration is listed and has a page. */
export function isIntegrationVisible(integration: Integration) {
  return (
    integration.is_active &&
    RELEASED_INTEGRATIONS.has(integrationSlug(integration))
  );
}

/** The integration's segment in its page URL, e.g. "Zoho Desk" -> "zoho-desk". */
export function integrationSlug(integration: Integration) {
  return integration.name.toLowerCase().replace(/\s+/g, "-");
}

export function IntegrationLogo({
  integration,
  className,
}: {
  integration: Integration;
  className?: string;
}) {
  const src = integration.logo || PLATFORM_LOGOS[integrationSlug(integration)];

  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-white text-lg font-semibold text-primary",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          width={128}
          height={128}
          className="size-3/4 rounded-md object-contain"
        />
      ) : (
        integration.name.charAt(0)
      )}
    </span>
  );
}

const STATUS_BADGES = {
  connected: { label: "Connected", variant: "default", icon: IconCheck },
  paused: { label: "Off", variant: "secondary", icon: IconPlayerPause },
  needs_reconnect: {
    label: "Reconnect needed",
    variant: "destructive",
    icon: null,
  },
} as const;

export function StatusBadge({
  status,
}: {
  status: ConnectedStoreIntegration["status"];
}) {
  const { label, variant, icon: StatusIcon } = STATUS_BADGES[status];

  return (
    <Badge variant={variant}>
      {StatusIcon && <StatusIcon data-icon="inline-start" />}
      {label}
    </Badge>
  );
}

function IntegrationCard({
  integration,
  connection,
}: {
  integration: Integration;
  connection?: ConnectedStoreIntegration;
}) {
  return (
    <Link
      href={`/settings/integrations/${integrationSlug(integration)}`}
      className="group flex min-h-48 flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="flex items-start justify-between gap-2">
        <IntegrationLogo integration={integration} />
        {connection && <StatusBadge status={connection.status} />}
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <h3 className="text-base font-semibold">{integration.name}</h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {integration.description}
        </p>
      </div>
      <span className="flex items-center gap-1 text-sm font-medium text-primary">
        {connection ? "Manage" : "Set up"}
        <IconArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export default function StoreIntegrationsTabContent() {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );

  const { FetchIntegrationsListData, FetchIntegrationsIsLoading } =
    useAppSelector(
      (state) => state.GetIntegrationReducer.FetchIntegrationsState,
    );

  const { FetchStoreIntegrationsListData, FetchStoreIntegrationsIsLoading } =
    useAppSelector(
      (state) => state.GetIntegrationReducer.FetchStoreIntegrationsState,
    );

  useEffect(() => {
    if (storeCode) {
      dispatch(FetchIntegrations());
      dispatch(FetchStoreIntegrations(storeCode));
    }
  }, [storeCode, dispatch]);

  if (FetchIntegrationsIsLoading || FetchStoreIntegrationsIsLoading) {
    return <LoadingState className="w-full" />;
  }

  const integrations = FetchIntegrationsListData.filter(isIntegrationVisible);

  if (integrations.length === 0) {
    return (
      <Empty className="w-full">
        <EmptyHeader>
          <EmptyMedia>
            <IconPlugConnected />
          </EmptyMedia>
          <EmptyTitle>No Integrations Available</EmptyTitle>
          <EmptyDescription>
            There is nothing to connect to this store yet. New platforms appear
            here as they are added.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const connections = new Map(
    FetchStoreIntegrationsListData.map((connection) => [
      connection.integration,
      connection,
    ]),
  );
  const categories = new Map<string, Integration[]>();
  for (const integration of integrations) {
    const { name } = integration.category;
    categories.set(name, [...(categories.get(name) ?? []), integration]);
  }

  return (
    <div className="flex w-full flex-col gap-8">
      {[...categories].map(([category, items]) => (
        <section key={category} className="flex flex-col gap-3">
          {/* A heading only helps to tell several groups apart. */}
          {categories.size > 1 && (
            <h2 className="text-lg font-semibold">{category}</h2>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((integration) => (
              <IntegrationCard
                key={integration.id}
                integration={integration}
                connection={connections.get(integration.id)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
