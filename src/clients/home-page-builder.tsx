"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconArrowRight,
  IconArrowsDiagonal,
  IconDeviceFloppy,
  IconHome,
  IconLink,
  IconMessage,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { getReadableText, mix, normalizeHex } from "@/lib/color";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoIcon } from "@/components/custom/info-icon";
import CustomizationLivePreview from "@/components/custom/customization-live-preview";
import { PreviewModalButton } from "@/components/custom/preview-modal-button";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";
import CustomizationActionButtons from "@/components/custom/customization-action-buttons";
import CustomizationQuickLinks from "@/components/custom/customization-quick-links";
import { UnsavedChangesDialog } from "@/components/custom/unsaved-changes-dialog";
import type { ReactNode } from "react";
import type {
  ActionButton,
  QuickLinkItem,
} from "@/components/custom/customization-types";
import { moveLink, renumber } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchWidgetCustomization,
  UpdateWidgetCustomization,
  type WidgetCustomizationDataResponse,
} from "@/redux/api-slice/customization-slice";

import {
  DEFAULT_WELCOME,
  WELCOME_LIMIT,
  MAX_QUICK_ACTIONS,
  MAX_QUICK_LINKS,
  QUICK_ACTION_NAME_LIMITS,
  QUICK_ACTION_MESSAGE_LIMITS,
  QUICK_LINK_NAME_LIMITS,
} from "@/lib/config";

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

  const colorVars = {
    "--pv-tint": mix(primary, "#ffffff", 0.88),
    "--pv-tint-hover": mix(primary, "#ffffff", 0.83),
    "--pv-border": mix(primary, "#ffffff", 0.76),
  } as React.CSSProperties;

  return (
    <Card className="overflow-hidden shadow-lg">
      <CardHeader>
        <div className="flex w-full items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Live Chatbot Preview
            <InfoIcon text="A live preview of your widget homepage with your welcome header, quick actions and quick links. Hit Save changes to publish them to your store." />
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="p-4">
          <div
            className="flex h-[calc(60vh+120px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm"
            style={colorVars}
          >
            <div
              className="px-4 pt-4"
              style={{ backgroundColor: primary, color: headerText }}
            >
              <div className="flex items-center gap-2.5">
                {logoUrl && (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoUrl}
                      alt=""
                      className="size-6 object-contain"
                    />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {storeName}
                </span>
                <IconArrowsDiagonal className="size-4" />
                <IconX className="ml-2 size-4" />
              </div>
              <p className="break-words pb-7 pt-7 text-xl font-bold leading-snug">
                {welcomeMessage}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <div className="flex flex-col gap-2">
                {actions.map((action, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-lg border border-[var(--pv-border)] bg-[var(--pv-tint)] px-3 py-2.5 transition-colors hover:bg-[var(--pv-tint-hover)]"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="break-words text-[13px] font-semibold">
                        {action.name}
                      </span>
                      {action.message && (
                        <span className="break-words text-xs">
                          {action.message}
                        </span>
                      )}
                    </span>
                    <span
                      className="flex size-5 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: primary, color: headerText }}
                    >
                      <IconArrowRight className="size-3" />
                    </span>
                  </div>
                ))}

                {links.length > 0 && (
                  <div className="shrink-0 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200">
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
                          <IconLink className="size-3.5 shrink-0 text-slate-500" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="pointer-events-none grid select-none grid-cols-2 border-t border-slate-200">
              <div
                className="flex flex-col items-center gap-0.5 pt-3 text-[11px]"
                style={{ color: primary }}
              >
                <IconHome className="size-5" />
                Home
              </div>
              <div className="flex flex-col items-center gap-0.5 pt-3 text-[11px] text-slate-900">
                <IconMessage className="size-5" />
                Messages
              </div>
            </div>

            <p className="py-3 text-center text-[11px] text-slate-500">
              Powered By <span className="font-semibold">StoreSignal</span>
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BlockRow({
  title,
  description,
  badge,
  control,
  disabled,
  children,
}: {
  title: string;
  description: string;
  badge?: ReactNode;
  control?: ReactNode;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold">{title}</span>
          <span className="text-xs text-muted-foreground">{description}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {badge}
          {control}
        </div>
      </div>
      <fieldset
        disabled={disabled}
        className="min-w-0 p-5 disabled:opacity-50 [&>div>div:first-child]:hidden [&>div]:border-0 [&>div]:p-0 [&>div]:shadow-none [&>div]:ring-0"
      >
        {children}
      </fieldset>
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
  const [showActionLimit, setShowActionLimit] = useState(false);
  const [showLinkLimit, setShowLinkLimit] = useState(false);
  const [linkErrors, setLinkErrors] = useState<Record<string, string>[]>([]);
  const linksEndRef = useRef<HTMLSpanElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const actionsOn = enabled && quickActionsEnabled;
  const linksOn = enabled && quickLinksEnabled;

  const welcomeLength = welcomeMessage.trim().length;
  const welcomeError = !enabled
    ? ""
    : welcomeLength < WELCOME_LIMIT.min
      ? `Header must be at least ${WELCOME_LIMIT.min} characters.`
      : welcomeLength > WELCOME_LIMIT.max
        ? `Header can be at most ${WELCOME_LIMIT.max} characters.`
        : "";

  const dirty =
    enabled !== savedEnabled ||
    quickActionsEnabled !== savedQuickActionsEnabled ||
    quickLinksEnabled !== savedQuickLinksEnabled ||
    welcomeMessage !== savedWelcomeMessage ||
    JSON.stringify(actionButtons) !== JSON.stringify(savedActionButtons) ||
    JSON.stringify(quickLinks) !== JSON.stringify(savedQuickLinks);

  const linkRowErrors = quickLinks.map((link, index) => {
    const row: Record<string, string> = { ...linkErrors[index] };
    if (link.label.trim().length < QUICK_LINK_NAME_LIMITS.min) {
      row.name = `Name must be at least ${QUICK_LINK_NAME_LIMITS.min} characters.`;
    }
    return row;
  });

  const hasError =
    welcomeError !== "" ||
    (actionsOn && pendingActionError) ||
    (linksOn && linkRowErrors.some((row) => Object.keys(row).length > 0));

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
    const name = button.name.trim();
    const message = button.message.trim();

    if (!name) {
      errors.name = "Name is required.";
    } else if (!/^[a-zA-Z\s\-'&]+$/.test(button.name)) {
      errors.name = "Use letters, spaces, hyphens, apostrophes or &.";
    } else if (name.length < QUICK_ACTION_NAME_LIMITS.min) {
      errors.name = `Name must be at least ${QUICK_ACTION_NAME_LIMITS.min} characters.`;
    }

    if (!message) {
      errors.message = "Message is required.";
    } else if (message.length < QUICK_ACTION_MESSAGE_LIMITS.min) {
      errors.message = `Message must be at least ${QUICK_ACTION_MESSAGE_LIMITS.min} characters.`;
    }
    return errors;
  };

  const validateLinks = () => {
    const errors = quickLinks.map((link) => {
      const row: Record<string, string> = {};
      const name = link.label.trim();
      if (!name) {
        row.name = "Name is required.";
      } else if (name.length < QUICK_LINK_NAME_LIMITS.min) {
        row.name = `Name must be at least ${QUICK_LINK_NAME_LIMITS.min} characters.`;
      } else if (name.length > QUICK_LINK_NAME_LIMITS.max) {
        row.name = `Name can be at most ${QUICK_LINK_NAME_LIMITS.max} characters.`;
      }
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
        link.priority > MAX_QUICK_LINKS
      ) {
        row.priority = `Priority must be between 1 and ${MAX_QUICK_LINKS}.`;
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
    if (storeId == null || !dirty || saving) return false;

    if (
      (linksOn && validateLinks()) ||
      (actionsOn && pendingActionError) ||
      welcomeError
    ) {
      toast.error("Please resolve the editor errors before saving.");
      return false;
    }

    setSaving(true);
    let saved = false;

    const actionsChanged =
      actionsOn &&
      JSON.stringify(actionButtons) !== JSON.stringify(savedActionButtons);
    const linksChanged =
      linksOn && JSON.stringify(quickLinks) !== JSON.stringify(savedQuickLinks);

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
          source: "home_page_builder",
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
            ...(enabled && welcomeMessage !== savedWelcomeMessage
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
        saved = true;
        const data = result.payload as WidgetCustomizationDataResponse;
        const homeEnabled = data?.is_home_page_enabled ?? enabled;
        setEnabled(homeEnabled);
        setSavedEnabled(homeEnabled);
        const value =
          data?.welcome_message ||
          (enabled ? welcomeMessage : savedWelcomeMessage);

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
        if (!actionsOn) setActionButtons(savedActionButtons);
        if (!linksOn) setQuickLinks(savedQuickLinks);
        setLinkErrors([]);
      }
    }

    setSaving(false);
    return saved;
  };

  const preview = enabled ? (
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
  ) : (
    <CustomizationLivePreview
      infoText="A live preview of your chat screen. Click Save changes to publish it to your store."
      readOnly
      showHomeTab={false}
      storeLabel={store?.name ?? "Your Store"}
      personaName={
        (previewData as { persona_name?: string } | null)?.persona_name
      }
      logoUrl={previewData?.logo ?? null}
      welcomeMessage={welcomeMessage}
      greetingMessage={
        previewData?.greeting_message || "Hi there! How can I help you today?"
      }
      themeColor={previewData?.primary_color || "#6c5ce7"}
      secondaryColor={previewData?.secondary_color || "#f1f5f9"}
      themeVars={
        {
          "--cb-primary": previewData?.primary_color || "#6c5ce7",
          "--cb-header-text": getReadableText(
            normalizeHex(previewData?.primary_color || "#6c5ce7") ?? "#6c5ce7",
          ),
          "--cb-icon-bg": mix(
            normalizeHex(previewData?.primary_color || "#6c5ce7") ?? "#6c5ce7",
            "#ffffff",
            0.88,
          ),
        } as React.CSSProperties
      }
      actionButtons={quickActionsEnabled ? actionButtons : []}
      quickLinks={[]}
      aiDisclaimer={{
        title: previewData?.ai_disclaimer_title,
        description: previewData?.ai_disclaimer_description,
      }}
    />
  );

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] w-full flex-col">
      <div className="flex flex-col gap-6 pb-6">
        {loading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 desktop:grid-cols-[minmax(0,1fr)_414px]">
            <div className="relative flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 px-5 py-2.5 shadow-sm desktop:z-10 desktop:col-start-2 desktop:-mt-[4.5rem]">
              {" "}
              <div className="flex flex-col">
                <span className="text-xs font-semibold">
                  {enabled ? "Homepage on" : "Homepage off"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {enabled
                    ? "Shoppers land on the homepage first"
                    : "The widget opens straight into chat"}
                </span>
              </div>
              <Switch
                checked={enabled}
                onCheckedChange={setEnabled}
                disabled={saving || storeId == null}
                aria-label="Show a homepage in the chat widget"
              />
            </div>

            {/* Left column: settings */}
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-4">
                <BlockRow
                  title="Welcome header"
                  description="Big heading on the home tab. Always shown."
                  disabled={!enabled}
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
                      maxLength={WELCOME_LIMIT.max}
                      aria-invalid={welcomeError !== ""}
                      disabled={saving}
                    />
                    <div className="mt-2 flex items-start justify-between gap-3">
                      {(welcomeError ||
                        (enabled &&
                          welcomeMessage.length >= WELCOME_LIMIT.max)) && (
                        <p className="text-xs text-destructive">
                          {welcomeError ||
                            `You've reached the ${WELCOME_LIMIT.max} characters limit.`}
                        </p>
                      )}
                      <Typography
                        variant="muted"
                        className="ml-auto shrink-0 text-xs"
                      >
                        {welcomeMessage.length}/{WELCOME_LIMIT.max} characters
                      </Typography>
                    </div>
                  </>
                </BlockRow>

                <UnsavedChangesDialog
                  isDirty={dirty}
                  isSaving={saving}
                  onSave={saveChanges}
                />

                <BlockRow
                  title="Quick actions"
                  badge={
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground/70">
                      {actionButtons.length} added
                    </span>
                  }
                  description="Tap-to-send buttons shown in the chat. Remove one with its ×, or add new ones below."
                  control={
                    <Switch
                      checked={enabled && quickActionsEnabled}
                      onCheckedChange={setQuickActionsEnabled}
                      disabled={saving || storeId == null || !enabled}
                      aria-label="Enable quick actions"
                    />
                  }
                  disabled={!actionsOn}
                >
                  <CustomizationActionButtons
                    actionButtons={actionButtons}
                    onChange={(quickActions) => {
                      const over = quickActions.length > MAX_QUICK_ACTIONS;
                      setShowActionLimit(over);
                      if (!over) setActionButtons(quickActions);
                    }}
                    validateActionButton={validateActionButton}
                    onPendingErrorChange={setPendingActionError}
                  />
                  {showActionLimit &&
                    actionButtons.length >= MAX_QUICK_ACTIONS && (
                      <p className="mt-2 text-xs text-destructive">
                        You can add up to {MAX_QUICK_ACTIONS} quick actions.
                      </p>
                    )}
                </BlockRow>

                <BlockRow
                  title="Quick links"
                  badge={
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground/70">
                      {quickLinks.length} added
                    </span>
                  }
                  description="Add up to 9 links with unique names and full URLs Shown in chat by priority (1–9); inactive links are hidden."
                  control={
                    <Switch
                      checked={enabled && quickLinksEnabled}
                      onCheckedChange={setQuickLinksEnabled}
                      disabled={saving || storeId == null || !enabled}
                      aria-label="Enable quick links"
                    />
                  }
                  disabled={!linksOn}
                >
                  <CustomizationQuickLinks
                    quickLinks={quickLinks}
                    rowErrors={linksOn ? linkRowErrors : []}
                    onUpdate={(index, patch) => {
                      setQuickLinks((current) => {
                        const updated = current.map((link, i) =>
                          i === index ? { ...link, ...patch } : link,
                        );
                        const position = patch.priority ?? 0;
                        return Number.isInteger(position) && position >= 1
                          ? moveLink(updated, index, position)
                          : updated;
                      });
                      setLinkErrors([]);
                    }}
                    onAdd={() => {
                      if (quickLinks.length >= MAX_QUICK_LINKS) {
                        setShowLinkLimit(true);
                        return;
                      }
                      setQuickLinks((current) =>
                        renumber([
                          ...current,
                          { label: "", url: "", priority: 10, active: true },
                        ]),
                      );
                      setTimeout(() =>
                        linksEndRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "nearest",
                        }),
                      );
                    }}
                    onRemove={(index) => {
                      setShowLinkLimit(false);
                      setQuickLinks((current) =>
                        renumber(current.filter((_, i) => i !== index)),
                      );
                      setLinkErrors([]);
                    }}
                  />
                  {showLinkLimit && quickLinks.length >= MAX_QUICK_LINKS && (
                    <p className="mt-2 text-xs text-destructive">
                      You can add up to {MAX_QUICK_LINKS} quick links.
                    </p>
                  )}
                  <span ref={linksEndRef} className="block scroll-mb-24" />
                </BlockRow>
              </div>
            </div>

            {/* Right column: widget preview, follows the homepage switch */}
            <div className="hidden desktop:sticky desktop:top-4 desktop:block">
              {preview}
            </div>
            <PreviewModalButton title="Widget preview" className="bottom-24">
              {preview}
            </PreviewModalButton>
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
            disabled={!dirty || saving || storeId == null || hasError}
          >
            {saving ? <Spinner /> : <IconDeviceFloppy className="size-4" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
