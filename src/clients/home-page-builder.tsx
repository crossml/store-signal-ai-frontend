"use client";

import { useEffect, useState } from "react";
import {
  IconArrowsDiagonal,
  IconChevronRight,
  IconClick,
  IconDeviceFloppy,
  IconExternalLink,
  IconHome,
  IconInfoCircle,
  IconLink,
  IconLock,
  IconMessage,
  IconPhoto,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { getReadableText, mix, normalizeHex } from "@/lib/color";

import { SectionCard } from "@/components/custom/section-card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";
import CustomizationActionButtons from "@/components/custom/customization-action-buttons";
import CustomizationQuickLinks from "@/components/custom/customization-quick-links";
import type { ReactNode } from "react";
import type {
  ActionButton,
  QuickLinkItem,
} from "@/components/custom/customization-types";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchWidgetCustomization,
  UpdateWidgetCustomization,
  type WidgetCustomizationDataResponse,
} from "@/redux/api-slice/customization-slice";

import { DEFAULT_WELCOME, WELCOME_LIMIT } from "@/lib/config";

type PreviewProps = {
  storeName: string;
  logoUrl: string | null;
  accent: string;
  welcomeMessage: string;
  actions: { name: string; message?: string }[];
  links: { label: string; url: string }[];
};

function HomePagePreview({
  storeName,
  logoUrl,
  accent,
  welcomeMessage,
  actions,
  links,
}: PreviewProps) {
  const primary = normalizeHex(accent) ?? "#6c5ce7";
  const headerText = getReadableText(primary);
  const tint = mix(primary, "#ffffff", 0.88);

  return (
    <div className="rounded-xl border border-border bg-muted/40 shadow-sm">
      <div className="flex items-center gap-2 border-b border-border px-5 py-4">
        <span className="text-sm font-semibold">Live Chatbot Preview</span>
        <IconInfoCircle className="size-4 text-muted-foreground" />
      </div>

      <div className="p-4">
        <div className="flex h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-md">
          <div
            className="px-4 pt-3"
            style={{ backgroundColor: primary, color: headerText }}
          >
            <div className="flex items-center gap-3">
              {logoUrl && (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoUrl} alt="" className="size-6 object-contain" />
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-bold">
                {storeName}
              </span>
              <IconArrowsDiagonal className="size-4" />
              <IconX className="size-4" />
            </div>
            <p className="break-words pb-4 pt-5 text-lg font-bold leading-snug">
              {welcomeMessage}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="flex flex-col gap-3">
              {actions.length > 0 && (
                <div className="flex flex-col gap-2">
                  {actions.map((action, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5"
                    >
                      <span
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ color: primary, backgroundColor: tint }}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          aria-hidden="true"
                          className="size-5"
                        >
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z" />
                        </svg>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[13px] font-semibold">
                          {action.name}
                        </span>
                        {action.message && (
                          <span className="truncate text-xs text-slate-500">
                            {action.message}
                          </span>
                        )}
                      </span>
                      <IconChevronRight className="size-4 shrink-0 text-slate-400" />
                    </div>
                  ))}
                </div>
              )}

              {links.length > 0 && (
                <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
                  {links.map((link, index) => {
                    const href = /^https?:\/\//i.test(link.url.trim())
                      ? link.url.trim()
                      : undefined;

                    return (
                      <a
                        key={index}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-3 py-2.5 text-[13px] hover:bg-slate-50"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {link.label}
                        </span>
                        <IconExternalLink className="size-3.5 shrink-0 text-slate-400" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-none grid select-none grid-cols-2 border-t border-slate-200">
            <div
              className="flex flex-col items-center gap-0.5 py-2 text-xs"
              style={{ color: primary }}
            >
              <IconHome className="size-5" />
              Home
            </div>
            <div className="flex flex-col items-center gap-0.5 py-2 text-xs text-slate-900">
              <IconMessage className="size-5" />
              Messages
            </div>
          </div>

          <p className="border-t border-slate-200 py-2 text-center text-[11px] text-slate-500">
            Powered By <span className="font-semibold">StoreSignal</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function BlockRow({
  icon,
  title,
  description,
  badge,
  control,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: ReactNode;
  control?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`overflow-hidden rounded-lg border transition-colors ${
        open ? "border-primary/60" : "border-foreground/15"
      }`}
    >
      <div className="flex items-center gap-3 pr-3 transition-colors hover:bg-muted/50">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex w-full items-center gap-3 px-3 py-3 text-left"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            {icon}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">{title}</span>
            <span className="text-xs text-foreground/65">{description}</span>
          </span>
          {badge}
          <IconChevronRight
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${
              open ? "rotate-90" : ""
            }`}
          />
        </button>
        {control}
      </div>
      {/* Stays mounted so unsaved input and error state aren't lost */}
      <div
        className={
          open
            ? "border-t border-border p-3 [&>div>div:first-child]:hidden"
            : "hidden"
        }
      >
        {children}
      </div>
    </div>
  );
}

export default function HomePageBuilder() {
  const dispatch = useAppDispatch();

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );

  const stores = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );

  const store = stores.find((item) => item.code === storeCode);
  const storeId = store ? Number(store.id) : null;

  const [enabled, setEnabled] = useState(false);
  const [savedEnabled, setSavedEnabled] = useState(false);
  const [quickActionsEnabled, setQuickActionsEnabled] = useState(true);
  const [savedQuickActionsEnabled, setSavedQuickActionsEnabled] =
    useState(true);
  const [quickLinksEnabled, setQuickLinksEnabled] = useState(true);
  const [savedQuickLinksEnabled, setSavedQuickLinksEnabled] = useState(true);
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME);
  const [savedWelcomeMessage, setSavedWelcomeMessage] =
    useState(DEFAULT_WELCOME);
  const [previewData, setPreviewData] =
    useState<WidgetCustomizationDataResponse | null>(null);
  const [actionButtons, setActionButtons] = useState<ActionButton[]>([]);
  const [savedActionButtons, setSavedActionButtons] = useState<ActionButton[]>(
    [],
  );
  const [quickLinks, setQuickLinks] = useState<QuickLinkItem[]>([]);
  const [savedQuickLinks, setSavedQuickLinks] = useState<QuickLinkItem[]>([]);
  const [pendingActionError, setPendingActionError] = useState(false);
  const [linkErrors, setLinkErrors] = useState<Record<string, string>[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openBlock, setOpenBlock] = useState<string | null>(null);

  const toggleBlock = (id: string) =>
    setOpenBlock((current) => (current === id ? null : id));

  const hasLinkErrors = linkErrors.some((row) => Object.keys(row).length > 0);

  const dirty =
    enabled !== savedEnabled ||
    quickActionsEnabled !== savedQuickActionsEnabled ||
    quickLinksEnabled !== savedQuickLinksEnabled ||
    welcomeMessage !== savedWelcomeMessage ||
    JSON.stringify(actionButtons) !== JSON.stringify(savedActionButtons) ||
    JSON.stringify(quickLinks) !== JSON.stringify(savedQuickLinks);

  const previewQuickLinks = quickLinks
    .filter((link) => link.active && link.label.trim().length > 0)
    .sort((a, b) => a.priority - b.priority);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      if (storeId == null) {
        setLoading(false);
        setEnabled(false);
        setSavedEnabled(false);
        setQuickActionsEnabled(true);
        setSavedQuickActionsEnabled(true);
        setQuickLinksEnabled(true);
        setSavedQuickLinksEnabled(true);
        setWelcomeMessage(DEFAULT_WELCOME);
        setSavedWelcomeMessage(DEFAULT_WELCOME);
        setActionButtons([]);
        setSavedActionButtons([]);
        setQuickLinks([]);
        setSavedQuickLinks([]);
        setLinkErrors([]);
        setPendingActionError(false);
        setPreviewData(null);
        return;
      }

      setLoading(true);
      setPreviewData(null);

      const result = await dispatch(FetchWidgetCustomization(storeId));
      if (!active) return;

      if (FetchWidgetCustomization.fulfilled.match(result)) {
        const data = result.payload as WidgetCustomizationDataResponse | null;
        const value = data?.is_home_page_enabled ?? false;
        const actionsEnabled = data?.is_quick_actions_enabled ?? true;
        const linksEnabled = data?.is_quick_links_enabled ?? true;
        const welcome = data?.welcome_message || DEFAULT_WELCOME;

        const actions = (data?.quick_actions ?? []).map((action) => ({
          id: action.id,
          name: action.name,
          message: action.message,
        }));
        const links = (data?.quick_links ?? []).map((link, index) => ({
          id: link.id,
          label: link.name ?? "",
          url: link.url ?? "",
          priority: link.priority ?? index + 1,
          active: link.is_active ?? true,
        }));

        setActionButtons(actions);
        setSavedActionButtons(actions);
        setQuickLinks(links);
        setSavedQuickLinks(links);
        setLinkErrors([]);
        setPendingActionError(false);
        setPreviewData(data);
        setEnabled(value);
        setSavedEnabled(value);
        setQuickActionsEnabled(actionsEnabled);
        setSavedQuickActionsEnabled(actionsEnabled);
        setQuickLinksEnabled(linksEnabled);
        setSavedQuickLinksEnabled(linksEnabled);
        setWelcomeMessage(welcome);
        setSavedWelcomeMessage(welcome);
      }

      setLoading(false);
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, [dispatch, storeId]);

  const validateActionButton = (
    button: ActionButton,
  ): Partial<ActionButton> => {
    const errors: Partial<ActionButton> = {};
    if (!button.name.trim()) {
      errors.name = "Name is required.";
    } else if (!/^[a-zA-Z\s\-'&]+$/.test(button.name)) {
      errors.name = "Use letters, spaces, hyphens, apostrophes or &.";
    }
    if (!button.message.trim()) {
      errors.message = "Message is required.";
    }
    return errors;
  };

  const validateLinks = () => {
    const errors = quickLinks.map((link) => {
      const row: Record<string, string> = {};
      if (!link.label.trim()) row.name = "Name is required.";
      if (!link.url.trim()) {
        row.url = "Link is required.";
      } else {
        try {
          const url = new URL(link.url);
          if (!["http:", "https:"].includes(url.protocol)) {
            row.url = "Enter a valid HTTP or HTTPS URL.";
          }
        } catch {
          row.url = "Enter a valid URL including https://.";
        }
      }
      if (
        !Number.isInteger(link.priority) ||
        link.priority < 1 ||
        link.priority > 9
      ) {
        row.priority = "Priority must be between 1 and 9.";
      }
      if (
        quickLinks.some(
          (other) =>
            other !== link &&
            other.label.trim().toLowerCase() ===
              link.label.trim().toLowerCase(),
        )
      ) {
        row.name = "This link name already exists.";
      }
      return row;
    });
    setLinkErrors(errors);
    return errors.some((row) => Object.keys(row).length > 0);
  };

  const saveChanges = async () => {
    if (storeId == null || !dirty || saving) return;

    if (pendingActionError || validateLinks()) {
      toast.error("Please resolve the editor errors before saving.");
      return;
    }

    setSaving(true);

    const actionsChanged =
      JSON.stringify(actionButtons) !== JSON.stringify(savedActionButtons);
    const linksChanged =
      JSON.stringify(quickLinks) !== JSON.stringify(savedQuickLinks);

    const actionsToggleChanged =
      quickActionsEnabled !== savedQuickActionsEnabled;
    const linksToggleChanged = quickLinksEnabled !== savedQuickLinksEnabled;

    if (
      enabled !== savedEnabled ||
      welcomeMessage !== savedWelcomeMessage ||
      actionsChanged ||
      linksChanged ||
      actionsToggleChanged ||
      linksToggleChanged
    ) {
      const result = await dispatch(
        UpdateWidgetCustomization({
          storeId,
          payload: {
            store: storeId,
            ...(enabled !== savedEnabled
              ? { is_home_page_enabled: enabled }
              : {}),
            ...(actionsToggleChanged
              ? { is_quick_actions_enabled: quickActionsEnabled }
              : {}),
            ...(linksToggleChanged
              ? { is_quick_links_enabled: quickLinksEnabled }
              : {}),
            ...(welcomeMessage !== savedWelcomeMessage
              ? { welcome_message: welcomeMessage }
              : {}),
            ...(actionsChanged ? { quick_actions: actionButtons } : {}),
            ...(linksChanged
              ? {
                  quick_links: quickLinks.map((link) => ({
                    id: link.id,
                    name: link.label.trim(),
                    url: link.url.trim(),
                    priority: link.priority,
                    is_active: link.active,
                  })),
                }
              : {}),
          },
        }),
      );

      if (UpdateWidgetCustomization.fulfilled.match(result)) {
        const data = result.payload as WidgetCustomizationDataResponse;
        const homeEnabled = data?.is_home_page_enabled ?? enabled;
        setEnabled(homeEnabled);
        setSavedEnabled(homeEnabled);
        const value = data?.welcome_message || welcomeMessage;

        setWelcomeMessage(value);
        setSavedWelcomeMessage(value);

        if (actionsToggleChanged) {
          const value = data?.is_quick_actions_enabled ?? quickActionsEnabled;
          setQuickActionsEnabled(value);
          setSavedQuickActionsEnabled(value);
        }

        if (linksToggleChanged) {
          const value = data?.is_quick_links_enabled ?? quickLinksEnabled;
          setQuickLinksEnabled(value);
          setSavedQuickLinksEnabled(value);
        }

        if (actionsChanged) {
          const actions =
            data?.quick_actions?.map((action) => ({
              id: action.id,
              name: action.name,
              message: action.message,
            })) ?? actionButtons;
          setActionButtons(actions);
          setSavedActionButtons(actions);
        }
        if (linksChanged) {
          const links =
            data?.quick_links?.map((link, index) => ({
              id: link.id,
              label: link.name,
              url: link.url,
              priority: link.priority ?? index + 1,
              active: link.is_active ?? true,
            })) ?? quickLinks;
          setQuickLinks(links);
          setSavedQuickLinks(links);
        }
        setLinkErrors([]);
      }
    }

    setSaving(false);
  };

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] w-full flex-col">
      <div className="flex flex-col gap-6 pb-6">
        {loading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* Left column: settings */}
            <div className="flex min-w-0 flex-col gap-4">
              <SectionCard
                title="Homepage"
                description="The first screen shoppers see when they open the chat widget."
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <Typography className="text-sm font-medium">
                      Show a homepage in the chat widget
                    </Typography>
                    <Typography variant="muted" className="text-xs">
                      {enabled
                        ? "Shoppers land on the homepage, then start a chat from it."
                        : "Off. The widget opens straight into a chat with your greeting."}
                    </Typography>
                  </div>

                  <Switch
                    checked={enabled}
                    onCheckedChange={setEnabled}
                    disabled={saving || storeId == null}
                    aria-label="Show a homepage in the chat widget"
                  />
                </div>
              </SectionCard>

              <SectionCard
                title="Blocks"
                description="Blocks show on the homepage in this order."
              >
                <div
                  className={`flex flex-col gap-2 ${enabled ? "" : "opacity-85"}`}
                >
                  <BlockRow
                    icon={<IconPhoto className="size-4" />}
                    title="Welcome header"
                    description="Big heading on the home tab. Always shown."
                    badge={
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <IconLock className="size-3" /> Always on
                      </span>
                    }
                    open={openBlock === "welcome"}
                    onToggle={() => toggleBlock("welcome")}
                  >
                    <>
                      <Input
                        id="homepage-welcome-message"
                        aria-label="Welcome header"
                        value={welcomeMessage}
                        onChange={(event) =>
                          setWelcomeMessage(event.target.value)
                        }
                        placeholder={DEFAULT_WELCOME}
                        maxLength={WELCOME_LIMIT}
                        disabled={saving}
                      />
                      <Typography variant="muted" className="mt-2 text-xs">
                        {welcomeMessage.length}/{WELCOME_LIMIT} characters
                      </Typography>
                    </>
                  </BlockRow>

                  <BlockRow
                    icon={<IconClick className="size-4" />}
                    title="Quick actions"
                    badge={
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground/70">
                        {actionButtons.length} added
                      </span>
                    }
                    description="Tap-to-send buttons shown in the chat. Remove one with its ×, or add new ones below."
                    control={
                      <Switch
                        checked={quickActionsEnabled}
                        onCheckedChange={setQuickActionsEnabled}
                        disabled={saving || storeId == null}
                        aria-label="Enable quick actions"
                      />
                    }
                    open={openBlock === "actions" || pendingActionError}
                    onToggle={() => toggleBlock("actions")}
                  >
                    <CustomizationActionButtons
                      actionButtons={actionButtons}
                      onChange={setActionButtons}
                      validateActionButton={validateActionButton}
                      onPendingErrorChange={setPendingActionError}
                    />
                  </BlockRow>

                  <BlockRow
                    icon={<IconLink className="size-4" />}
                    title="Quick links"
                    badge={
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground/70">
                        {quickLinks.length} added
                      </span>
                    }
                    description="Links shown inside the chat. Order follows priority (1–9); inactive links are hidden."
                    control={
                      <Switch
                        checked={quickLinksEnabled}
                        onCheckedChange={setQuickLinksEnabled}
                        disabled={saving || storeId == null}
                        aria-label="Enable quick links"
                      />
                    }
                    open={openBlock === "links" || hasLinkErrors}
                    onToggle={() => toggleBlock("links")}
                  >
                    <CustomizationQuickLinks
                      quickLinks={quickLinks}
                      rowErrors={linkErrors}
                      onUpdate={(index, patch) => {
                        setQuickLinks((current) =>
                          current.map((link, i) =>
                            i === index ? { ...link, ...patch } : link,
                          ),
                        );
                        setLinkErrors([]);
                      }}
                      onAdd={() => {
                        if (quickLinks.length >= 9) {
                          toast.error("You can add up to 9 quick links.");
                          return;
                        }
                        setQuickLinks((current) => [
                          ...current,
                          {
                            label: "",
                            url: "",
                            priority: current.length + 1,
                            active: true,
                          },
                        ]);
                      }}
                      onRemove={(index) => {
                        setQuickLinks((current) =>
                          current.filter((_, i) => i !== index),
                        );
                        setLinkErrors([]);
                      }}
                    />
                  </BlockRow>
                </div>
              </SectionCard>
            </div>

            {/* Right column: widget preview, follows the homepage switch */}
            <div className="xl:sticky xl:top-4">
              <HomePagePreview
                storeName={
                  (
                    previewData as { persona_name?: string } | null
                  )?.persona_name?.trim() ||
                  (store?.name ?? "Your Store")
                }
                logoUrl={previewData?.logo ?? null}
                accent={previewData?.primary_color || "#6c5ce7"}
                welcomeMessage={welcomeMessage}
                actions={quickActionsEnabled ? actionButtons : []}
                links={quickLinksEnabled ? previewQuickLinks : []}
              />
            </div>
          </div>
        )}
      </div>

      {/* Sticky action bar */}
      <div className="sticky bottom-0 z-10 -mx-1 mt-auto flex items-center justify-between gap-3 border-t border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${
              dirty ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
          <Typography variant="muted" className="text-xs">
            {dirty ? "You have unsaved changes" : "All changes saved"}
          </Typography>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={saveChanges}
            disabled={!dirty || saving || storeId == null}
          >
            {saving ? <Spinner /> : <IconDeviceFloppy className="size-4" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
