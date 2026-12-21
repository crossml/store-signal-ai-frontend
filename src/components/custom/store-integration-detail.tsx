"use client";

import {
  ConnectStoreIntegration,
  DisconnectStoreIntegration,
  FetchIntegrations,
  FetchIntegrationWebhook,
  FetchStoreIntegrations,
  SetStoreIntegrationEnabled,
  type ConnectedStoreIntegration,
  type Integration,
  type IntegrationAttribute,
  type IntegrationWebhookSetup,
} from "@/redux/api-slice/integrations-slice";
import {
  IconArrowLeft,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconLock,
  IconPlugConnectedX,
} from "@tabler/icons-react";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { applyServerFieldErrors, serverFieldErrors } from "@/lib/form-errors";
import { useEffect, useState } from "react";
import { useFormik } from "formik";
import { toast } from "sonner";
import Link from "next/link";
import { InfoIcon } from "@/components/custom/info-icon";
import { LoadingState } from "@/components/custom/loading-state";
import {
  SYNC_SETTINGS_PLATFORMS,
  SyncSettingsSection,
} from "@/components/custom/store-integration-settings";
import {
  HELPDESK_SLUGS,
  IntegrationLogo,
  StatusBadge,
  integrationSlug,
} from "@/components/custom/store-integrations-tab-content";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const LIST_HREF = "/settings/integrations";

// How often to ask whether the first webhook has arrived, while the setup is open.
const WEBHOOK_POLL_MS = 5000;

// What the merchant should have at hand before they start, keyed by slug.
const REQUIREMENTS: Record<string, string[]> = {
  freshdesk: [
    "Admin access to your Freshdesk account",
    "Your Freshdesk API key",
    "The Growth plan or higher, which Freshdesk requires for webhooks",
  ],
  zendesk: [
    "Admin access to your Zendesk account",
    "A confidential OAuth client, created in Admin Center",
    "That client's ID and secret",
  ],
  gorgias: [
    "Admin access to your Gorgias account",
    "Your Gorgias email and REST API key",
  ],
  intercom: [
    "Admin access to your Intercom workspace",
    "An app in the Intercom Developer Hub",
    "That app's access token and client secret",
  ],
};

// Saved attributes worth showing to the merchant, in display order.
const ACCOUNT_DETAILS = [
  { key: "account_name", label: "Account" },
  { key: "username", label: "Email" },
];

const howItWorks = (name: string) => [
  {
    title: "Connect your account",
    text: `Add your ${name} details once. We check that they work before saving them.`,
  },
  {
    title: "Add the webhook",
    text: `We give you a link to paste into ${name}. It lets ${name} tell us the moment something happens. Takes about 5 minutes.`,
  },
  {
    title: "A customer writes in",
    text: `Their ticket in ${name} shows up in your StoreSignal help desk, along with new messages.`,
  },
  {
    title: "Your team responds",
    text: `Reply or resolve from StoreSignal and ${name} is updated too, so both places show the same thing.`,
  },
];

function NumberedList({
  items,
}: {
  items: { title?: string; text: string }[];
}) {
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item, index) => (
        <li key={item.text} className="flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
            {index + 1}
          </span>
          <div className="flex flex-col gap-0.5 pt-0.5 text-sm">
            {item.title && <span className="font-medium">{item.title}</span>}
            <span className="text-muted-foreground">{item.text}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

// Attributes vary per integration, so form values are keyed by attribute `code`.
type IntegrationFormValues = Record<string, string>;

function inputTypeFor(type: IntegrationAttribute["type"]): string {
  if (type === "password") return "password";
  if (type === "url") return "url";
  return "text";
}

function ConnectCard({
  integration,
  storeCode,
}: {
  integration: Integration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();

  const { ConnectStoreIntegrationIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.ConnectStoreIntegrationState,
  );

  // Attributes come back ordered from the API; sort defensively so the form
  // renders deterministically regardless of payload order.
  const attributes = [...integration.attributes].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  const formik = useFormik<IntegrationFormValues>({
    initialValues: Object.fromEntries(attributes.map((a) => [a.code, ""])),
    // So the button is off from the start, while the fields are still empty.
    validateOnMount: true,
    validate: (values) => {
      const errors: Record<string, string> = {};
      for (const attr of attributes) {
        if (attr.is_required && !values[attr.code]?.trim()) {
          errors[attr.code] = `${attr.display_name} is required`;
        }
      }
      return errors;
    },
    onSubmit: async (values) => {
      const attribute = attributes.map((attr) => ({
        key: attr.code,
        value: values[attr.code]?.trim() ?? "",
      }));

      const result = await dispatch(
        ConnectStoreIntegration({
          store_code: storeCode,
          integration: integration.id,
          attribute,
        }),
      );

      if (ConnectStoreIntegration.fulfilled.match(result)) {
        dispatch(FetchStoreIntegrations(storeCode));
        return;
      }
      // Credentials are only ever wrong according to the server, so its
      // verdict has to land on the field it rejected. What names no field
      // (the helpdesk can't be reached) is shown over the button instead.
      applyServerFieldErrors(formik, result.payload);
      const named = serverFieldErrors(result.payload);
      const general = attributes.some((a) => named[a.code])
        ? undefined
        : (named.integration ??
          (result.payload as { message?: string } | undefined)?.message ??
          `Couldn't connect ${integration.name}. Please try again.`);
      formik.setStatus(general);
    },
  });

  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    formik.setStatus(undefined);
    formik.handleChange(event);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Connect {integration.name}
          <InfoIcon text="Enter your account details. We'll check them before anything is saved." />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-5">
          {integration.steps_for_creds && (
            <div className="rounded-lg bg-primary/5 p-3 text-sm">
              <div
                className="editor-container__editor flex flex-col gap-2"
                dangerouslySetInnerHTML={{
                  __html: integration.steps_for_creds,
                }}
              />
            </div>
          )}

          {attributes.map((attribute) => {
            const error =
              formik.touched[attribute.code] && formik.errors[attribute.code];

            return (
              <Field key={attribute.code} className="w-full gap-1.5">
                <FieldLabel htmlFor={attribute.code}>
                  {attribute.display_name}
                </FieldLabel>

                {attribute.type === "select" ? (
                  <Select
                    value={formik.values[attribute.code] ?? ""}
                    onValueChange={(value) => {
                      formik.setStatus(undefined);
                      formik.setFieldValue(attribute.code, value);
                      formik.setFieldTouched(attribute.code, true, false);
                    }}
                  >
                    <SelectTrigger
                      id={attribute.code}
                      className="w-full"
                      aria-invalid={Boolean(error)}
                    >
                      <SelectValue placeholder={attribute.display_name} />
                    </SelectTrigger>
                    <SelectContent>
                      {(attribute.options ?? []).map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={attribute.code}
                    name={attribute.code}
                    type={inputTypeFor(attribute.type)}
                    placeholder={
                      attribute.placeholder ?? attribute.display_name
                    }
                    autoComplete="off"
                    aria-invalid={Boolean(error)}
                    value={formik.values[attribute.code] ?? ""}
                    onChange={onChange}
                    onBlur={formik.handleBlur}
                  />
                )}

                {error && (
                  <p className="text-xs text-destructive">
                    {formik.errors[attribute.code]}
                  </p>
                )}
              </Field>
            );
          })}

          {formik.status && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {formik.status}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <IconLock className="size-3.5" />
              Your keys are stored encrypted.
            </span>
            <Button
              type="submit"
              disabled={ConnectStoreIntegrationIsLoading || !formik.isValid}
            >
              {ConnectStoreIntegrationIsLoading && (
                <Spinner data-icon="inline-start" />
              )}
              Connect {integration.name}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it yourself.");
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1 rounded-lg border bg-muted/40 py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 text-xs break-all select-all">
          {value}
        </code>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Copy ${label}`}
          onClick={copy}
        >
          <IconCopy />
        </Button>
      </div>
    </div>
  );
}

function LiveBadge() {
  return (
    <Badge
      variant="outline"
      className="border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    >
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      Live
    </Badge>
  );
}

function WebhookGuides({
  guides,
}: {
  guides: IntegrationWebhookSetup["guides"];
}) {
  const list = (steps: string[]) => (
    <NumberedList items={steps.map((text) => ({ text }))} />
  );

  if (guides.length === 1) return list(guides[0].steps);

  return (
    <Tabs defaultValue={guides[0]?.title} className="gap-5">
      <TabsList className="h-auto! max-w-full flex-wrap justify-start">
        {guides.map((guide) => (
          <TabsTrigger
            key={guide.title}
            value={guide.title}
            className="flex-none px-3"
          >
            {guide.title}
          </TabsTrigger>
        ))}
      </TabsList>
      {guides.map((guide) => (
        <TabsContent key={guide.title} value={guide.title}>
          {list(guide.steps)}
        </TabsContent>
      ))}
    </Tabs>
  );
}

/**
 * The webhook the merchant has to add in their helpdesk. Keeps checking until
 * the first delivery arrives, so they can see that their setup works.
 */
function WebhookCard({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();
  const [setup, setSetup] = useState<IntegrationWebhookSetup | null>(null);
  const [error, setError] = useState("");
  const paused = connection.status === "paused";
  const polling = !paused && !setup?.last_event_at;
  // Once it works the steps are only needed again if the store asks to see them.
  const [showSteps, setShowSteps] = useState<boolean | null>(null);
  const stepsOpen = showSteps ?? !setup?.last_event_at;
  const connectionId = connection.id;

  useEffect(() => {
    let stale = false;
    const load = async () => {
      const result = await dispatch(
        FetchIntegrationWebhook({ store_code: storeCode, id: connectionId }),
      );
      if (stale) return;
      if (FetchIntegrationWebhook.fulfilled.match(result)) {
        setSetup(result.payload);
        setError("");
      } else {
        setError(result.payload ?? "Couldn't load the webhook details.");
      }
    };

    load();
    const timer = polling ? setInterval(load, WEBHOOK_POLL_MS) : undefined;
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [dispatch, connectionId, storeCode, polling]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Webhook setup
            <InfoIcon
              text={
                paused
                  ? `This integration is off, so we ignore anything ${integration.name} sends. Turn it on to continue.`
                  : `Add this in ${integration.name} so it can tell us the moment something happens. This page updates by itself once it works.`
              }
            />
          </CardTitle>
          <div className="flex items-center gap-2">
            {setup &&
              (paused ? (
                <Badge variant="secondary">Turned off</Badge>
              ) : setup.last_event_at ? (
                <LiveBadge />
              ) : (
                <Badge variant="secondary">
                  <Spinner data-icon="inline-start" />
                  Waiting for the first event
                </Badge>
              ))}
            {setup?.last_event_at && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={stepsOpen}
                onClick={() => setShowSteps(!stepsOpen)}
              >
                {stepsOpen ? (
                  <IconChevronUp data-icon="inline-start" />
                ) : (
                  <IconChevronDown data-icon="inline-start" />
                )}
                {stepsOpen ? "Hide setup steps" : "Show setup steps"}
              </Button>
            )}
          </div>
        </div>
        {setup?.last_event_at && (
          <CardDescription>
            {`Last heard from ${integration.name} on ${new Date(setup.last_event_at).toLocaleString()}.`}
          </CardDescription>
        )}
      </CardHeader>
      {stepsOpen && (
        <CardContent>
          {setup ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-4">
                <h4 className="text-sm font-medium">1. Copy these values</h4>
                {setup.fields.map((field) => (
                  <CopyField key={field.label} {...field} />
                ))}
              </div>
              <div className="flex flex-col gap-4 border-t pt-5">
                <h4 className="text-sm font-medium">
                  2. Add them in {integration.name}
                </h4>
                <WebhookGuides guides={setup.guides} />
              </div>
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            <LoadingState label="Loading webhook details…" className="py-4" />
          )}
        </CardContent>
      )}
    </Card>
  );
}

function OnOffSwitch({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // What the dialog asks about. Set when it opens and kept while it closes,
  // so its text doesn't flip as the new status arrives.
  const [turningOn, setTurningOn] = useState(false);
  const enabled = connection.status === "connected";
  const { name } = integration;

  const ask = (checked: boolean) => {
    setTurningOn(checked);
    setOpen(true);
  };

  const confirm = async () => {
    setSaving(true);
    const result = await dispatch(
      SetStoreIntegrationEnabled({
        store_code: storeCode,
        id: connection.id,
        enabled: turningOn,
      }),
    );
    if (SetStoreIntegrationEnabled.fulfilled.match(result)) {
      await dispatch(FetchStoreIntegrations(storeCode));
      setOpen(false);
    }
    setSaving(false);
  };

  return (
    <>
      <label className="flex items-center gap-3 rounded-lg border bg-card px-4 py-2.5">
        <span className="text-sm font-medium">{enabled ? "On" : "Off"}</span>
        <Switch
          checked={enabled}
          onCheckedChange={ask}
          aria-label="Turn this integration on or off"
        />
      </label>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Turn {turningOn ? "on" : "off"} {name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {turningOn
                ? `New tickets and replies from ${name} will start coming in again, and your replies will be sent to ${name}. You don't need to set up the webhook again.`
                : `Tickets and replies from ${name} will stop coming in, and your replies won't be sent to ${name}. Your keys, webhook and existing tickets stay as they are, so you can turn it back on anytime.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              // Stays open while the request runs; closed on success.
              onClick={(event) => {
                event.preventDefault();
                confirm();
              }}
            >
              {saving && <Spinner data-icon="inline-start" />}
              Turn {turningOn ? "on" : "off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DisconnectButton({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);

  const { DisconnectStoreIntegrationIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.DisconnectStoreIntegrationState,
  );

  const disconnect = async () => {
    const result = await dispatch(
      DisconnectStoreIntegration({ store_code: storeCode, id: connection.id }),
    );
    if (DisconnectStoreIntegration.fulfilled.match(result)) {
      setOpen(false);
      dispatch(FetchStoreIntegrations(storeCode));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full text-destructive">
          <IconPlugConnectedX data-icon="inline-start" />
          Disconnect
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {integration.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Your saved keys and this webhook link will be deleted, and syncing
            with {integration.name} will stop. Tickets that already came in will
            stay. To connect again you&apos;ll need your keys and a new webhook
            in {integration.name}. If you only want to pause it, turn it off
            instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={DisconnectStoreIntegrationIsLoading}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={DisconnectStoreIntegrationIsLoading}
            // Stays open while the request runs; closed on success.
            onClick={(event) => {
              event.preventDefault();
              disconnect();
            }}
          >
            {DisconnectStoreIntegrationIsLoading && (
              <Spinner data-icon="inline-start" />
            )}
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function BackLink() {
  return (
    <Button variant="ghost" size="sm" className="-ml-2 self-start" asChild>
      <Link href={LIST_HREF}>
        <IconArrowLeft data-icon="inline-start" />
        Integrations
      </Link>
    </Button>
  );
}

export default function StoreIntegrationDetail({ slug }: { slug: string }) {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const stores = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );
  const integrations = useAppSelector(
    (state) =>
      state.GetIntegrationReducer.FetchIntegrationsState
        .FetchIntegrationsListData,
  );
  const connections = useAppSelector(
    (state) =>
      state.GetIntegrationReducer.FetchStoreIntegrationsState
        .FetchStoreIntegrationsListData,
  );

  // The store the data on screen belongs to. Until it matches, the lists in
  // Redux may still be empty or another store's. Later refetches (after a
  // connect or a switch) don't reset it, so the page doesn't flash.
  const [loadedFor, setLoadedFor] = useState("");

  useEffect(() => {
    if (!storeCode) return;
    let stale = false;
    Promise.all([
      dispatch(FetchIntegrations()),
      dispatch(FetchStoreIntegrations(storeCode)),
    ]).then(() => {
      if (!stale) setLoadedFor(storeCode);
    });
    return () => {
      stale = true;
    };
  }, [storeCode, dispatch]);

  if (!storeCode || loadedFor !== storeCode) {
    return <LoadingState className="w-full" />;
  }

  const integration = integrations.find(
    (item) => integrationSlug(item) === slug,
  );

  if (!integration) {
    return (
      <div className="flex flex-col gap-6 p-4">
        <BackLink />
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <IconPlugConnectedX />
            </EmptyMedia>
            <EmptyTitle>Integration not found</EmptyTitle>
            <EmptyDescription>
              This integration doesn&apos;t exist or isn&apos;t available right
              now.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const connection = connections.find(
    (item) => item.integration === integration.id,
  );
  // A store uses one helpdesk at a time; the backend enforces it.
  const otherHelpdesk = integrations.find(
    (item) =>
      item.id !== integration.id &&
      HELPDESK_SLUGS.has(integrationSlug(item)) &&
      connections.some((c) => c.integration === item.id),
  );
  const storeName =
    stores.find((store) => store.code === storeCode)?.name ?? storeCode;
  const requirements = REQUIREMENTS[slug] ?? [];
  const details = [
    { label: "Store", value: storeName },
    ...ACCOUNT_DETAILS.flatMap(({ key, label }) => {
      const value = connection?.attributes.find((a) => a.key === key)?.value;
      return value ? [{ label, value }] : [];
    }),
  ];

  const webhookCard = connection && (
    <WebhookCard
      key={connection.id}
      integration={integration}
      connection={connection}
      storeCode={storeCode}
    />
  );

  return (
    <div className="flex min-h-full w-full flex-col gap-6 p-4">
      <BackLink />

      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <IntegrationLogo integration={integration} className="size-16" />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-xl font-semibold tracking-tight">
                {integration.name}
              </h1>
              {connection && <StatusBadge status={connection.status} />}
            </div>
            <p className="text-sm text-muted-foreground">
              {integration.description}
            </p>
          </div>
        </div>
        {connection && (
          <OnOffSwitch
            integration={integration}
            connection={connection}
            storeCode={storeCode}
          />
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {connection ? (
            SYNC_SETTINGS_PLATFORMS.has(slug) ? (
              <SyncSettingsSection
                key={`settings-${connection.id}`}
                integration={integration}
                connection={connection}
                storeCode={storeCode}
                webhook={webhookCard}
              />
            ) : (
              webhookCard
            )
          ) : otherHelpdesk ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {otherHelpdesk.name} is connected to this store
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                A store can use one helpdesk at a time. Disconnect{" "}
                {otherHelpdesk.name} first to connect {integration.name}.
              </CardContent>
            </Card>
          ) : (
            <ConnectCard
              key={`${integration.id}-${storeCode}`}
              integration={integration}
              storeCode={storeCode}
            />
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {connection ? (
            <Card>
              <CardHeader>
                <CardTitle>Connection</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <dl className="flex flex-col gap-3 text-sm">
                  {details.map(({ label, value }) => (
                    <div key={label} className="flex flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="font-medium break-all">{value}</dd>
                    </div>
                  ))}
                </dl>
                <DisconnectButton
                  integration={integration}
                  connection={connection}
                  storeCode={storeCode}
                />
              </CardContent>
            </Card>
          ) : (
            requirements.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    What you&apos;ll need
                    <InfoIcon
                      text={
                        <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                          {howItWorks(integration.name).map((step) => (
                            <li key={step.title}>
                              <span className="font-medium">{step.title}.</span>{" "}
                              {step.text}
                            </li>
                          ))}
                        </ol>
                      }
                    />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-3 text-sm">
                    {requirements.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <IconCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span className="text-muted-foreground">{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )
          )}
        </aside>
      </div>
    </div>
  );
}
