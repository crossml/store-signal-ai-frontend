"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useFormik } from "formik";

import { LoadingState } from "@/components/custom/loading-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUPPORTED_LANGUAGES } from "@/lib/ticket-options";
import {
  FetchStoreDetails,
  FetchWidgetScript,
  UpdateStoreDetails,
  SetStoreActive,
} from "@/redux/api-slice/stores-slice";
import {
  ExternalLink,
  MoreVertical,
  Save,
  ShoppingBag,
  Copy,
  Eye,
  EyeOff,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { StoreConfigurations } from "@/clients/store-configurations";
import { ENDPOINTS } from "@/lib/config";
import { axiosInstance } from "@/redux/axios-config";

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });
const CURRENCIES = Intl.supportedValuesOf("currency");

const currencySymbol = (code: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: code,
    currencyDisplay: "narrowSymbol",
  })
    .formatToParts(0)
    .find((p) => p.type === "currency")?.value;

const gmtOffset = (zone: string) =>
  new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "shortOffset" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;

const formatDate = (value: string, timeZone: string) =>
  new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
    timeZone: timeZone || undefined,
  });

function Field({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {help && <span className="text-xs text-muted-foreground">{help}</span>}
    </div>
  );
}
function DropdownField({
  label,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const selected = options.find((o) => o.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`${label}: ${selected?.label ?? "not selected"}`}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[var(--radix-dropdown-menu-trigger-width)]"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function StoreDetailsScreen() {
  const params = useParams<{ storeCode: string }>();
  const storeCode = params?.storeCode ?? "";
  const dispatch = useAppDispatch();
  const { data, isSaving } = useAppSelector(
    (state) => state.GetStoresReducer.StoreDetailsState,
  );
  const script = useAppSelector(
    (state) =>
      state.GetStoresReducer.FetchWidgetScriptState.FetchWidgetScriptData,
  );
  const [failedCode, setFailedCode] = useState<string | null>(null);
  const [shownKeyCode, setShownKeyCode] = useState<string | null>(null);
  const failed = failedCode === storeCode;
  const showKey = shownKeyCode === storeCode;
  const [tab, setTab] = useState("general");

  useEffect(() => {
    dispatch(FetchStoreDetails(storeCode)).then((result) =>
      setFailedCode(
        FetchStoreDetails.rejected.match(result) ? storeCode : null,
      ),
    );
    dispatch(FetchWidgetScript(storeCode));
  }, [dispatch, storeCode]);

  const [confirming, setConfirming] = useState(false);
  const disconnect = async () => {
    const result = await dispatch(
      SetStoreActive({ code: storeCode, active: false }),
    );
    setConfirming(false);
    if (!SetStoreActive.fulfilled.match(result)) return;
    // Shopify stores are disconnected by uninstalling the app there.
    if (result.payload.uninstallUrl)
      window.location.assign(result.payload.uninstallUrl);
    else dispatch(FetchStoreDetails(storeCode));
  };
  const formik = useFormik({
    initialValues: {
      currency: data?.currency ?? "",
      default_language: data?.default_language ?? "",
      country: data?.country ?? null,
      time_zone: data?.time_zone ?? "",
    },
    enableReinitialize: true,
    onSubmit: async (values) => {
      await dispatch(UpdateStoreDetails({ code: storeCode, ...values }));
    },
  });

  const [countries, setCountries] = useState<
    { id: number; name: string; time_zones?: string[] }[]
  >([]);

  useEffect(() => {
    axiosInstance
      .get(ENDPOINTS.fetchCountries(), { useBackend: true })
      .then((r) => setCountries(r.data.data.results ?? r.data.data))
      .catch(() => setCountries([]));
  }, []);

  if (failed)
    return (
      <p className="p-6 text-sm text-destructive">
        Couldn&apos;t load this store.
      </p>
    );
  if (!data || data.code !== storeCode)
    return <LoadingState label="Loading store…" />;

  const key = script?.widget_key ?? "";
  const currencies = CURRENCIES.includes(data.currency)
    ? CURRENCIES
    : [data.currency, ...CURRENCIES];
  const timeZones =
    countries.find((c) => c.id === formik.values.country)?.time_zones ?? [];

  return (
    <form
      onSubmit={formik.handleSubmit}
      className="flex min-h-full flex-col gap-6 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Link href="/settings">Settings</Link>
          <span>›</span>
          <Link href="/settings/store">Stores</Link>
          <span>›</span>
          <span className="text-foreground">{data.name}</span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-lg border">
              <ShoppingBag className="size-6 text-green-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold">{data.name}</h1>
                <Badge variant="secondary">{data.code}</Badge>
                <Badge
                  variant="outline"
                  className={
                    data.is_active
                      ? "border-green-200 bg-green-50 text-green-700"
                      : ""
                  }
                >
                  ● {data.is_active ? "Active" : "Deactivated"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                <span className="capitalize">{data.platform}</span>
                {" · "}
                <a
                  href={data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary"
                >
                  {data.url.replace(/^https?:\/\//, "")}
                </a>
                {" · "}Connected{" "}
                {new Date(data.created_at).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" asChild>
              <a href={data.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink data-icon="inline-start" /> Open store
              </a>
            </Button>
            {script?.embed_url && (
              <Button type="button" variant="outline" asChild>
                <a
                  href={script.embed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink data-icon="inline-start" /> Open theme editor
                </a>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="More actions"
                >
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-[var(--radix-dropdown-menu-trigger-width)]"
              >
                <DropdownMenuItem
                  onSelect={() => navigator.clipboard.writeText(data.code)}
                >
                  Copy store code
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => navigator.clipboard.writeText(data.url)}
                >
                  Copy store URL
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <div className="border-b">
          <TabsList variant="line">
            <TabsTrigger
              value="general"
              className="data-[state=active]:!text-primary data-[state=active]:after:!bg-primary"
            >
              General information
            </TabsTrigger>
            <TabsTrigger
              value="configurations"
              className="data-[state=active]:!text-primary data-[state=active]:after:!bg-primary"
            >
              Configurations
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="general">
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Card className="border shadow-none ring-0">
              <CardHeader className="border-b bg-card">
                <CardTitle>Store details</CardTitle>
                <CardDescription>
                  Basic information about this store.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Store name"
                  help={
                    data.platform === "shopify"
                      ? "Comes from Shopify and can't be changed here."
                      : "Can't be changed here."
                  }
                >
                  <Input value={data.name} disabled />
                </Field>
                <Field
                  label="Store URL"
                  help={
                    data.platform === "shopify" ? "Set by Shopify." : undefined
                  }
                >
                  <Input value={data.url} disabled />
                </Field>

                <Field
                  label="Currency"
                  help="Prices in chat are shown in this currency."
                >
                  <DropdownField
                    label="Currency"
                    value={formik.values.currency}
                    options={currencies.map((code) => ({
                      value: code,
                      label: `${code} · ${currencyNames.of(code)} (${currencySymbol(code)})`,
                    }))}
                    disabled={!data.is_active}
                    onChange={(v) => formik.setFieldValue("currency", v)}
                  />
                </Field>

                <Field
                  label="Default language"
                  help="Used until the assistant detects the shopper's language."
                >
                  <DropdownField
                    label="Default language"
                    value={formik.values.default_language}
                    options={SUPPORTED_LANGUAGES.map((l) => ({
                      value: l.code,
                      label: l.name,
                    }))}
                    disabled={!data.is_active}
                    onChange={(v) =>
                      formik.setFieldValue("default_language", v)
                    }
                  />
                </Field>

                <Field label="Country" help="Where the store is based.">
                  <DropdownField
                    label="Country"
                    placeholder="Select a country"
                    value={
                      formik.values.country ? String(formik.values.country) : ""
                    }
                    options={countries.map((c) => ({
                      value: String(c.id),
                      label: c.name,
                    }))}
                    disabled={!data.is_active}
                    onChange={(v) => {
                      if (Number(v) === formik.values.country) return;
                      const country = countries.find((c) => c.id === Number(v));
                      formik.setFieldValue("country", Number(v));
                      formik.setFieldValue(
                        "time_zone",
                        country?.time_zones?.[0] ?? "",
                      );
                    }}
                  />
                </Field>

                <Field
                  label="Time zone"
                  help="Used for chat times, reports and follow-ups."
                >
                  <DropdownField
                    label="Time zone"
                    placeholder="Select a time zone"
                    value={formik.values.time_zone}
                    options={timeZones.map((zone) => ({
                      value: zone,
                      label: `${zone} (${gmtOffset(zone)})`,
                    }))}
                    disabled={!data.is_active || !timeZones.length}
                    onChange={(v) => formik.setFieldValue("time_zone", v)}
                  />
                </Field>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4">
              <Card className="border shadow-none ring-0">
                <CardHeader className="border-b bg-card">
                  <CardTitle>Developer</CardTitle>
                  <CardDescription>
                    Use these if your developer installs the widget by hand.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 text-sm">
                  <dl className="grid grid-cols-[7rem_1fr] gap-y-3">
                    <dt className="text-muted-foreground">Store code</dt>
                    <dd>{data.code}</dd>
                    <dt className="text-muted-foreground">Platform</dt>
                    <dd className="capitalize">{data.platform}</dd>
                    <dt className="text-muted-foreground">Created</dt>
                    <dd>{formatDate(data.created_at, data.time_zone)}</dd>
                    <dt className="text-muted-foreground">Last updated</dt>
                    <dd>{formatDate(data.updated_at, data.time_zone)}</dd>
                  </dl>
                  {key && (
                    <Field
                      label="Widget key"
                      help="Keep it private. Anyone with it can load your widget."
                    >
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          aria-label="Widget key"
                          className="min-w-0 flex-1"
                          value={
                            showKey
                              ? key
                              : `${key.slice(0, 16)}••••••••${key.slice(-8)}`
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={showKey ? "Hide key" : "Show key"}
                          onClick={() =>
                            setShownKeyCode(showKey ? null : storeCode)
                          }
                        >
                          {showKey ? <EyeOff /> : <Eye />}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Copy key"
                          onClick={() => navigator.clipboard.writeText(key)}
                        >
                          <Copy />
                        </Button>
                      </div>
                    </Field>
                  )}
                </CardContent>
              </Card>

              {data.is_active && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Disconnect store</p>
                    <p className="text-xs text-muted-foreground">
                      Removes the chat from {data.name}. Chats and orders stay.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 border-destructive/30 text-destructive"
                    onClick={() =>
                      confirming ? disconnect() : setConfirming(true)
                    }
                  >
                    {confirming ? "Confirm" : "Disconnect"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent
          value="configurations"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <StoreConfigurations
            storeCode={storeCode}
            storeName={data.name}
            embedUrl={script?.embed_url}
          />
        </TabsContent>
      </Tabs>

      {tab === "general" && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-auto flex items-center justify-between gap-2 border-t bg-background px-4 py-3 md:-mx-6 md:-mb-6 md:px-6">
          <span className="flex items-center gap-2 text-sm">
            {formik.dirty && (
              <>
                <span className="size-2 rounded-full bg-orange-400" />
                You have unsaved changes
              </>
            )}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!formik.dirty || isSaving}
              onClick={() => formik.resetForm()}
            >
              Discard
            </Button>
            <Button type="submit" disabled={!formik.dirty || isSaving}>
              {isSaving ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <Save data-icon="inline-start" />
              )}
              Save changes
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
