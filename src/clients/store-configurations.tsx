"use client";

import { useEffect, useState } from "react";
import { Copy, ExternalLink, Save, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { bestErrorMessage, errorEnvelope } from "@/lib/api-errors";
import { ENDPOINTS } from "@/lib/config";
import { axiosInstance } from "@/redux/axios-config";
import { FetchWidgetStatus } from "@/redux/api-slice/stores-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

const SNIPPET = '<div id="store-signal-pdp-questions"></div>';

type Config = {
  allowed_ips: string[];
  is_product_faq_enabled: boolean;
  is_follow_ups_allowed: boolean;
  is_chat_suggestions_enabled: boolean;
  thread_inactivity_timeout: number;
  product_faq_available: boolean;
};

function Section({
  title,
  help,
  action,
  children,
}: {
  title: string;
  help: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="gap-0 border pb-0 shadow-none ring-0">
      <CardHeader className="flex items-center justify-between gap-3 border-b bg-card">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{help}</CardDescription>
        </div>
        {action}
      </CardHeader>
      <CardContent className="flex flex-col divide-y p-0">
        {children}
      </CardContent>
    </Card>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">How to install</p>
      <ol className="flex flex-col gap-2 rounded-md border bg-muted/40 p-3 text-sm">
        {items.map((item, index) => (
          <li key={item} className="flex items-center gap-3">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full border bg-background text-xs">
              {index + 1}
            </span>
            {item}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Toggle({
  title,
  help,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  help: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{help}</p>
      </div>
      <Switch
        aria-label={title}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}

export function StoreConfigurations({
  storeCode,
  storeName,
  embedUrl,
}: {
  storeCode: string;
  storeName?: string;
  embedUrl?: string | null;
}) {
  const dispatch = useAppDispatch();
  const live = useAppSelector(
    (state) => state.GetStoresReducer.WidgetLive[storeCode],
  );
  const [saved, setSaved] = useState<Config | null>(null);
  const [form, setForm] = useState<Config | null>(null);
  const [ip, setIp] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // src/clients/store-configurations.tsx, line 127
  const url = `${ENDPOINTS.storeDetails()}?store_code=${encodeURIComponent(storeCode)}`;

  const load = (data: Config) => {
    setSaved(data);
    setForm(data);
    setIp("");
  };

  useEffect(() => {
    dispatch(FetchWidgetStatus(storeCode));
    axiosInstance
      .get(url, { useBackend: true })
      .then((response) => load(response.data.data))
      .catch(() => setFailed(true));
  }, [dispatch, storeCode, url]);

  if (failed)
    return (
      <p className="text-sm text-destructive">
        Couldn&apos;t load the configuration.
      </p>
    );
  if (!form || !saved)
    return <p className="text-sm text-muted-foreground">Loading…</p>;

  const set = (changes: Partial<Config>) =>
    setForm((current) => current && { ...current, ...changes });

  const addIp = () => {
    const value = ip.trim();
    if (value && !form.allowed_ips.includes(value))
      set({ allowed_ips: [...form.allowed_ips, value] });
    setIp("");
  };

  // Send only what changed.
  const changes = Object.fromEntries(
    Object.entries(form).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(saved[key as keyof Config]),
    ),
  );
  const dirty = Object.keys(changes).length > 0;

  const save = async () => {
    setSaving(true);
    try {
      const response = await axiosInstance.patch(url, changes, {
        useBackend: true,
      });
      load(response.data.data);
      toast.success("Configuration saved.");
    } catch (error) {
      toast.error("Couldn't save the configuration.", {
        description: bestErrorMessage(
          errorEnvelope(error),
          "Try again in a moment.",
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  const themeButton = embedUrl && (
    <Button type="button" variant="outline" size="sm" asChild>
      <a href={embedUrl} target="_blank" rel="noopener noreferrer">
        <ExternalLink data-icon="inline-start" /> Open theme editor
      </a>
    </Button>
  );

  const status =
    live === undefined
      ? "Checking…"
      : live === null
        ? "Unknown"
        : live
          ? "Live"
          : "Not live";

  return (
    <div className="flex w-full flex-col gap-4">
      <Section
        title="Chat widget"
        help="Add the chat to your storefront and choose who sees it."
        action={themeButton}
      >
        <div className="flex flex-col gap-3 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <ShoppingBag className="size-4 text-green-600" />
            Live theme
            <Badge
              variant="outline"
              className={
                live ? "border-green-200 bg-green-50 text-green-700" : ""
              }
            >
              ● {status}
            </Badge>
          </div>
          {embedUrl && (
            <Steps
              items={[
                "Click Open theme editor. Shopify opens your live theme with the chat switched on.",
                "Check that the chat bubble shows in the preview, then click Save.",
                "Come back here and refresh. The status shows Live once the chat is on.",
              ]}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5 px-4 py-3">
          <p className="text-sm font-medium">Allowed IPs</p>
          <p className="text-xs text-muted-foreground">
            Limit the widget to certain public IP addresses, for example while
            you test it.
          </p>
          {form.allowed_ips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.allowed_ips.map((item) => (
                <Badge key={item} variant="secondary" className="gap-1">
                  {item}
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() =>
                      set({
                        allowed_ips: form.allowed_ips.filter((x) => x !== item),
                      })
                    }
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
          <Input
            aria-label="Allowed IPs"
            value={ip}
            placeholder="e.g. 203.0.113.42, press Enter to add"
            onChange={(e) => setIp(e.target.value)}
            onBlur={addIp}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addIp();
              }
            }}
          />
          <p className="text-xs text-muted-foreground">
            Leave empty to show the widget to every visitor.
          </p>
        </div>
      </Section>

      <Section
        title="Product page questions"
        help="Questions under the buy button on each product page."
        action={themeButton}
      >
        <div className="px-4 py-3">
          <Toggle
            title={`Show questions on ${storeName ? `${storeName}’s ` : ""}product pages`}
            help="A few questions per product. A tap opens the chat with the answer."
            checked={form.is_product_faq_enabled}
            disabled={!form.product_faq_available}
            onChange={(v) => set({ is_product_faq_enabled: v })}
          />
        </div>
        <div className="flex flex-col gap-3 px-4 py-3">
          <Steps
            items={[
              "Open the theme editor and choose Products › Default product.",
              "Under Product information, add a Custom Liquid block and paste the snippet below.",
              "Move the block under Buy buttons and click Save.",
            ]}
          />
          <div className="flex items-center justify-between gap-3 rounded-md bg-black p-2 pl-3 text-white">
            <code className="overflow-x-auto text-xs">{SNIPPET}</code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                navigator.clipboard
                  .writeText(SNIPPET)
                  .then(() => toast.success("Snippet copied."))
              }
            >
              <Copy data-icon="inline-start" /> Copy snippet
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            A product shows questions a short while after it syncs.
          </p>
        </div>
      </Section>

      <Section
        title="Assistant behaviour"
        help="What the assistant does in this store’s chats."
      >
        <div className="flex flex-col gap-3 px-4 py-3">
          <Toggle
            title="Follow-ups"
            help="The assistant can message a shopper again about an open question or an order."
            checked={form.is_follow_ups_allowed}
            onChange={(v) => set({ is_follow_ups_allowed: v })}
          />
          <Toggle
            title="Chat suggestions"
            help="Suggested questions above the chat button."
            checked={form.is_chat_suggestions_enabled}
            onChange={(v) => set({ is_chat_suggestions_enabled: v })}
          />
        </div>
        <div className="flex flex-col gap-1.5 px-4 py-3">
          <p className="text-sm font-medium">Close inactive chats after</p>
          <div className="flex items-center gap-2 text-sm">
            <Input
              type="number"
              min={1}
              className="w-20"
              aria-label="Minutes"
              value={form.thread_inactivity_timeout || ""}
              onChange={(e) =>
                set({ thread_inactivity_timeout: Number(e.target.value) })
              }
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            />
            minutes
          </div>
          <p className="text-xs text-muted-foreground">
            Time without a new message before a chat closes.
          </p>
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 flex items-center justify-between gap-2 border-t bg-background px-4 py-3 md:-mx-6 md:-mb-6 md:px-6">
        <span className="flex items-center gap-2 text-sm">
          {dirty && (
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
            disabled={!dirty || saving}
            onClick={() => load(saved)}
          >
            Discard
          </Button>
          <Button type="button" disabled={!dirty || saving} onClick={save}>
            <Save data-icon="inline-start" /> Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
