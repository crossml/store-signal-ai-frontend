"use client";
import { SectionCard } from "@/components/custom/section-card";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormik } from "formik";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { toast } from "sonner";
import z from "zod";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchWidgetCustomization,
  UpdateWidgetCustomization,
  UpdateWidgetCustomizationWithImage,
  type AiDisclaimer,
  type DisplayStyle,
  type LauncherPosition,
  type UpdateWidgetCustomizationPayload,
  type WidgetCustomizationDataResponse,
  type WidgetQuickAction,
  type WidgetQuickLink,
} from "@/redux/api-slice/customization-slice";
import { darken, getReadableText, mix, normalizeHex } from "@/lib/color";
import { isValidUrl, normalizeUrl } from "@/lib/url";
import {
  applyServerFieldErrors,
  formikErrorsFromZod,
  serverFieldErrors,
} from "@/lib/form-errors";
import CustomizationTheme from "@/components/custom/customization-theme";
import CustomizationActionButtons from "@/components/custom/customization-action-buttons";
import CustomizationBranding from "@/components/custom/customization-branding";
import CustomizationChatSuggestions from "@/components/custom/customization-chat-suggestions";
import CustomizationVisitorTracking from "@/components/custom/customization-visitor-tracking";
import CustomizationQuickLinks from "@/components/custom/customization-quick-links";
import CustomizationLauncher, {
  DEFAULT_LAUNCHER_DISPLAY,
  DEFAULT_LAUNCHER_POSITION,
  LAUNCHER_TEXT_LIMITS,
} from "@/components/custom/customization-launcher";
import CustomizationThinking, {
  DEFAULT_THINKING_DISPLAY,
  THINKING_TEXT_LIMITS,
} from "@/components/custom/customization-thinking";
import { PreviewModalButton } from "@/components/custom/preview-modal-button";
import { UnsavedChangesDialog } from "@/components/custom/unsaved-changes-dialog";
import CustomizationLivePreview from "@/components/custom/customization-live-preview";
import type {
  ActionButton,
  ColorKey,
  QuickLinkItem,
} from "@/components/custom/customization-types";
import PersonaIdentity from "@/clients/persona-identity";
import BrandVoiceToneStyleEditor from "@/clients/tone";
import type { SettingsSectionHandle } from "@/redux/api-slice/customization-slice";
import { moveLink, renumber } from "@/lib/utils";
import {
  DEFAULT_GREETING,
  DEFAULT_WELCOME,
  DEFAULT_PRIMARY,
  DEFAULT_SECONDARY,
  DEFAULT_TERTIARY,
  GREETING_MIN_LENGTH,
} from "@/lib/config";

/** The saved texts, or one empty box to start from when there are none. */
const toTextRows = (texts: string[] = []) => (texts.length ? [...texts] : [""]);

type CustomizationFormValues = {
  welcome_message: string;
  greeting_message: string;
  quick_links: { name: string; url: string }[];
  quick_actions: ActionButton[];
  launcher_texts: string[];
  thinking_texts: string[];
};

const customizationValidationSchema = z
  .object({
    welcome_message: z.string(),
    greeting_message: z
      .string()
      .trim()
      .min(
        GREETING_MIN_LENGTH,
        `Greeting message must be at least ${GREETING_MIN_LENGTH} characters.`,
      ),
    quick_links: z.array(
      z.object({
        name: z.string(),
        url: z.string(),
      }),
    ),
    quick_actions: z.array(
      z.object({
        id: z.number().optional(),
        name: z
          .string()
          .trim()
          .min(1, "Name is required.")
          .regex(
            /^[a-zA-Z\s\-'&]+$/,
            "Only letters, spaces, apostrophes, hyphens, and ampersand are allowed.",
          ),
        message: z.string().trim().min(1, "Message is required."),
      }),
    ),
  })
  .superRefine((values, ctx) => {
    const seenNames = new Set<string>();
    values.quick_links.forEach((link, index) => {
      const name = link.name.trim().toLowerCase();
      if (!name && link.url.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["quick_links", index, "name"],
          message: "Name is required.",
        });
      }
      if (name && seenNames.has(name)) {
        ctx.addIssue({
          code: "custom",
          path: ["quick_links", index, "name"],
          message: "Duplicate name",
        });
      }
      if (name) seenNames.add(name);
      if (link.url && !isValidUrl(link.url)) {
        ctx.addIssue({
          code: "custom",
          path: ["quick_links", index, "url"],
          message: "Enter a valid URL",
        });
      }
    });
  });

const customizationErrorsFromZod = (values: CustomizationFormValues) => {
  const result = customizationValidationSchema.safeParse(values);
  const errors = result.success
    ? {}
    : (formikErrorsFromZod(result.error.issues) as Record<string, unknown>);
  const rowErrors =
    "quick_links" in errors && Array.isArray(errors.quick_links)
      ? (errors.quick_links as Record<string, string>[])
      : [];
  return { errors, rowErrors };
};

/** The error for a list of texts with none filled in, or one longer than
 *  allowed; the backend's messages (core/validators.py validate_text_list). */
const textListError = (texts: string[], label: string, max: number) => {
  if (!texts.some((text) => text.trim())) {
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} text is required.`;
  }
  return texts.some((text) => text.trim().length > max)
    ? `Each ${label} text must be at most ${max} characters.`
    : undefined;
};

export default function Customization() {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const stores = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );

  const store = stores.find((item) => item.code === storeCode);
  const storeId = store ? Number(store.id) : null;
  const storeLabel = store?.name ?? "Selected store";
  const isWooCommerce = store?.platform === "woocommerce";

  const [savingAll, setSavingAll] = useState(false);
  const [personaDirty, setPersonaDirty] = useState(false);
  const [toneDirty, setToneDirty] = useState(false);

  const [personaName, setPersonaName] = useState("");
  const [personaError, setPersonaError] = useState(false);
  const personaRef = useRef<SettingsSectionHandle>(null);
  const toneRef = useRef<SettingsSectionHandle>(null);
  const widgetSaveSucceededRef = useRef(false);
  const loadedWidgetDataRef = useRef<WidgetCustomizationDataResponse | null>(
    null,
  );

  const [themeColor, setThemeColor] = useState(DEFAULT_PRIMARY);
  const [themeHexInput, setThemeHexInput] = useState(DEFAULT_PRIMARY);
  const [secondaryColor, setSecondaryColor] = useState(DEFAULT_SECONDARY);
  const [secondaryHexInput, setSecondaryHexInput] = useState(DEFAULT_SECONDARY);
  const [tertiaryColor, setTertiaryColor] = useState(DEFAULT_TERTIARY);
  const [tertiaryHexInput, setTertiaryHexInput] = useState(DEFAULT_TERTIARY);

  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME);
  const [greetingMessage, setGreetingMessage] = useState(DEFAULT_GREETING);
  /** Per-row field errors for Quick Links from the last rejected save,
   *  indexed the same way as `quickLinks`. */
  const [quickLinkRowErrors, setQuickLinkRowErrors] = useState<
    Record<string, string>[]
  >([]);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const logoObjectUrlRef = useRef<string | null>(null);

  const [launcherPosition, setLauncherPosition] = useState<LauncherPosition>(
    DEFAULT_LAUNCHER_POSITION,
  );
  const [launcherDisplay, setLauncherDisplay] = useState<DisplayStyle>(
    DEFAULT_LAUNCHER_DISPLAY,
  );
  const [launcherMobileDisplay, setLauncherMobileDisplay] =
    useState<DisplayStyle>(DEFAULT_LAUNCHER_DISPLAY);
  const [thinkingDisplay, setThinkingDisplay] = useState<DisplayStyle>(
    DEFAULT_THINKING_DISPLAY,
  );

  const [actionButtons, setActionButtons] = useState<ActionButton[]>([]);
  const [quickLinks, setQuickLinks] = useState<QuickLinkItem[]>([]);
  const [aiDisclaimer, setAiDisclaimer] = useState<AiDisclaimer | null>(null);
  const [chatSuggestionsEnabled, setChatSuggestionsEnabled] = useState(true);
  const [hesitationEnabled, setHesitationEnabled] = useState(true);
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [hasQuickActionError, setHasQuickActionError] = useState(false);
  const [hasQuickActionChanges, setHasQuickActionChanges] = useState(false);

  const formik = useFormik<CustomizationFormValues>({
    initialValues: {
      welcome_message: DEFAULT_WELCOME,
      greeting_message: DEFAULT_GREETING,
      quick_links: [],
      quick_actions: [],
      launcher_texts: toTextRows(),
      thinking_texts: toTextRows(),
    },
    validate: (values) => {
      const { errors, rowErrors } = customizationErrorsFromZod(values);
      setQuickLinkRowErrors(rowErrors);
      // An empty or over-long text list stops the save.
      const launcherTextsError = textListError(
        values.launcher_texts,
        "button",
        LAUNCHER_TEXT_LIMITS.max,
      );
      if (launcherTextsError) errors.launcher_texts = launcherTextsError;
      const thinkingTextsError = textListError(
        values.thinking_texts,
        "thinking",
        THINKING_TEXT_LIMITS.max,
      );
      if (thinkingTextsError) errors.thinking_texts = thinkingTextsError;
      return errors;
    },
    onSubmit: async (values) => {
      widgetSaveSucceededRef.current = false;
      if (storeId == null) return false;

      const quickActions: WidgetQuickAction[] = actionButtons.map((button) => ({
        ...(button.id != null ? { id: button.id } : {}),
        name: button.name,
        message: button.message,
      }));
      const quickLinksPayload: WidgetQuickLink[] = normalizedQuickLinks.map(
        (link) => ({
          ...(link.id != null ? { id: link.id } : {}),
          name: link.label.trim(),
          url: normalizeUrl(link.url),
          priority: link.priority,
          is_active: link.active,
        }),
      );

      const payload: UpdateWidgetCustomizationPayload = {
        store: storeId,
        primary_color: themeColor,
        secondary_color: secondaryColor,
        tertiary_color: tertiaryColor,
        welcome_message: values.welcome_message,
        greeting_message: values.greeting_message.trim(),
        quick_actions: quickActions,
        quick_links: quickLinksPayload,
        is_chat_suggestions_enabled: chatSuggestionsEnabled,
        is_hesitation_help_enabled: hesitationEnabled,
        ...(isWooCommerce && { is_visitor_tracking_enabled: trackingEnabled }),
        launcher_position: launcherPosition,
        launcher_display: launcherDisplay,
        launcher_mobile_display: launcherMobileDisplay,
        launcher_texts: values.launcher_texts
          .map((text) => text.trim())
          .filter(Boolean),
        thinking_display: thinkingDisplay,
        thinking_texts: values.thinking_texts
          .map((text) => text.trim())
          .filter(Boolean),
      };
      // A removed image is cleared; a kept one is left out of the request.
      if (!logoUrl) payload.logo = null;

      formik.setErrors({});
      setQuickLinkRowErrors([]);
      try {
        let result;
        if (logoFile) {
          result = await dispatch(
            UpdateWidgetCustomizationWithImage({
              storeId,
              payload,
              logoFile,
              source: "widget_customization",
            }),
          );
        } else {
          result = await dispatch(
            UpdateWidgetCustomization({
              storeId,
              payload,
              source: "widget_customization",
            }),
          );
        }

        const fulfilled =
          UpdateWidgetCustomization.fulfilled.match(result) ||
          UpdateWidgetCustomizationWithImage.fulfilled.match(result);

        if (fulfilled) {
          formik.resetForm({ values });
          populate(result.payload as WidgetCustomizationDataResponse);
          setHasQuickActionChanges(false);
        } else {
          const errors = serverFieldErrors(result.payload);
          const rowErrors: Record<string, string>[] = [];
          for (const [key, message] of Object.entries(errors)) {
            const match = /^quick_links\.(\d+)\.(.+)$/.exec(key);
            if (!match) continue;
            const index = Number(match[1]);
            const field = match[2];
            rowErrors[index] = { ...rowErrors[index], [field]: message };
          }
          applyServerFieldErrors(formik, result.payload);
          setQuickLinkRowErrors(rowErrors);
        }
        widgetSaveSucceededRef.current = fulfilled;
        return fulfilled;
      } catch (error) {
        console.error("Widget customization save failed:", error);
        toast.error("Failed to save widget customization.");
        widgetSaveSucceededRef.current = false;
        return false;
      }
    },
  });

  const greetingError = customizationErrorsFromZod(formik.values).errors
    .greeting_message as string | undefined;
  const launcherTextsError = textListError(
    formik.values.launcher_texts,
    "button",
    LAUNCHER_TEXT_LIMITS.max,
  );
  const fieldErrors = {
    ...formik.errors,
    ...(greetingError && { greeting_message: greetingError }),
    ...(launcherTextsError && { launcher_texts: launcherTextsError }),
  } as Record<string, string>;

  // Everything Save sends, to tell edits from what was loaded. Most of it
  // lives outside formik, so formik's own `dirty` can't say.
  const snapshot = JSON.stringify({
    themeColor,
    secondaryColor,
    tertiaryColor,
    welcomeMessage,
    greetingMessage,
    logoUrl,
    launcherPosition,
    launcherDisplay,
    launcherMobileDisplay,
    launcherTexts: formik.values.launcher_texts,
    thinkingDisplay,
    thinkingTexts: formik.values.thinking_texts,
    actionButtons,
    quickLinks,
    chatSuggestionsEnabled,
    hesitationEnabled,
    trackingEnabled,
  });
  // `populate` clears it; it is taken again once the loaded values render.
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  if (savedSnapshot === null) setSavedSnapshot(snapshot);
  const widgetIsDirty = savedSnapshot !== null && snapshot !== savedSnapshot;

  const applyColor = (which: ColorKey, value: string) => {
    const normalized = normalizeHex(value) ?? value;
    if (which === "primary") {
      setThemeColor(normalized);
      setThemeHexInput(normalized);
    } else if (which === "secondary") {
      setSecondaryColor(normalized);
      setSecondaryHexInput(normalized);
    } else {
      setTertiaryColor(normalized);
      setTertiaryHexInput(normalized);
    }
  };

  const handleHexChange = (which: ColorKey, raw: string) => {
    const withHash = raw.startsWith("#") ? raw : `#${raw}`;
    if (which === "primary") setThemeHexInput(withHash);
    else if (which === "secondary") setSecondaryHexInput(withHash);
    else setTertiaryHexInput(withHash);
    const normalized = normalizeHex(withHash);
    if (normalized) applyColor(which, normalized);
  };

  const revokeLogoObjectUrl = () => {
    if (logoObjectUrlRef.current) {
      URL.revokeObjectURL(logoObjectUrlRef.current);
      logoObjectUrlRef.current = null;
    }
  };

  const populate = (data: WidgetCustomizationDataResponse | null) => {
    loadedWidgetDataRef.current = data;
    revokeLogoObjectUrl();
    setLogoFile(null);
    setSavedSnapshot(null);

    if (!data) {
      applyColor("primary", DEFAULT_PRIMARY);
      applyColor("secondary", DEFAULT_SECONDARY);
      applyColor("tertiary", DEFAULT_TERTIARY);
      setWelcomeMessage(DEFAULT_WELCOME);
      setGreetingMessage(DEFAULT_GREETING);
      setLogoUrl(null);
      setLauncherPosition(DEFAULT_LAUNCHER_POSITION);
      setLauncherDisplay(DEFAULT_LAUNCHER_DISPLAY);
      setLauncherMobileDisplay(DEFAULT_LAUNCHER_DISPLAY);
      setThinkingDisplay(DEFAULT_THINKING_DISPLAY);
      setActionButtons([]);
      setQuickLinks([]);
      setAiDisclaimer(null);
      setChatSuggestionsEnabled(true);
      setHesitationEnabled(true);
      setTrackingEnabled(false);
      formik.setValues({
        welcome_message: DEFAULT_WELCOME,
        greeting_message: DEFAULT_GREETING,
        quick_links: [],
        quick_actions: [],
        launcher_texts: toTextRows(),
        thinking_texts: toTextRows(),
      });
      return;
    }

    applyColor("primary", data.primary_color ?? DEFAULT_PRIMARY);
    applyColor("secondary", data.secondary_color ?? DEFAULT_SECONDARY);
    applyColor("tertiary", data.tertiary_color ?? DEFAULT_TERTIARY);
    const nextWelcome = data.welcome_message || DEFAULT_WELCOME;
    const nextGreeting = data.greeting_message?.trim()
      ? data.greeting_message
      : DEFAULT_GREETING;
    const nextActionButtons = (data.quick_actions ?? []).map((action) => ({
      id: action.id,
      name: action.name,
      message: action.message,
    }));
    const nextQuickLinks = (data.quick_links ?? []).map((link) => ({
      id: link.id,
      label: link.name,
      url: link.url,
      priority: link.priority,
      active: link.is_active,
    }));
    setWelcomeMessage(nextWelcome);
    setGreetingMessage(nextGreeting);
    setLogoUrl(data.logo?.trim() ? data.logo : null);
    setLauncherPosition(data.launcher_position ?? DEFAULT_LAUNCHER_POSITION);
    setLauncherDisplay(data.launcher_display ?? DEFAULT_LAUNCHER_DISPLAY);
    setLauncherMobileDisplay(
      data.launcher_mobile_display ?? DEFAULT_LAUNCHER_DISPLAY,
    );
    setThinkingDisplay(data.thinking_display ?? DEFAULT_THINKING_DISPLAY);
    setActionButtons(nextActionButtons);
    setQuickLinks(nextQuickLinks);
    setAiDisclaimer(
      data.ai_disclaimer_title || data.ai_disclaimer_description
        ? {
            title: data.ai_disclaimer_title,
            description: data.ai_disclaimer_description,
          }
        : null,
    );
    setChatSuggestionsEnabled(data.is_chat_suggestions_enabled ?? true);
    setHesitationEnabled(data.is_hesitation_help_enabled ?? true);
    setTrackingEnabled(data.is_visitor_tracking_enabled ?? false);
    formik.setValues({
      welcome_message: nextWelcome,
      greeting_message: nextGreeting,
      quick_actions: nextActionButtons,
      quick_links: nextQuickLinks.map((link) => ({
        name: link.label,
        url: link.url,
      })),
      launcher_texts: toTextRows(data.launcher_texts),
      thinking_texts: toTextRows(data.thinking_texts),
    });
  };

  const isDirty = widgetIsDirty || personaDirty || toneDirty;

  const hasError =
    personaError ||
    Boolean(
      fieldErrors.welcome_message ||
      fieldErrors.greeting_message ||
      fieldErrors.launcher_texts,
    ) ||
    quickLinkRowErrors.some((row) => row && Object.keys(row).length > 0);

  const saveAll = async (): Promise<boolean> => {
    if (savingAll) return false;

    const shouldSaveWidget = widgetIsDirty;
    const shouldSavePersona = personaDirty;
    const shouldSaveTone = toneDirty;

    if (!shouldSaveWidget && !shouldSavePersona && !shouldSaveTone) {
      return true;
    }

    setSavingAll(true);

    try {
      const validations: Promise<boolean>[] = [];

      if (shouldSaveWidget) {
        validations.push(
          formik
            .validateForm()
            .then(
              (errors) => !errors.greeting_message && !errors.launcher_texts,
            ),
        );
      }

      if (shouldSavePersona) {
        validations.push(
          personaRef.current
            ? personaRef.current.validate()
            : Promise.resolve(false),
        );
      }

      if (shouldSaveTone) {
        validations.push(
          toneRef.current ? toneRef.current.validate() : Promise.resolve(false),
        );
      }

      const validationResults = await Promise.all(validations);

      if (validationResults.some((valid) => !valid)) {
        toast.error("Please fix the validation errors before saving.");
        return false;
      }

      const saves: Promise<boolean>[] = [];

      if (shouldSaveWidget) {
        saves.push(
          (async () => {
            widgetSaveSucceededRef.current = false;

            try {
              await formik.submitForm();
              return widgetSaveSucceededRef.current;
            } catch {
              return false;
            }
          })(),
        );
      }

      if (shouldSavePersona) {
        saves.push(
          personaRef.current
            ? personaRef.current.save()
            : Promise.resolve(false),
        );
      }

      if (shouldSaveTone) {
        saves.push(
          toneRef.current ? toneRef.current.save() : Promise.resolve(false),
        );
      }

      const saveResults = await Promise.all(saves);
      const allSaved = saveResults.every(Boolean);

      if (!allSaved) {
        toast.error(
          "Some settings could not be saved. Successfully saved sections are up to date; failed sections still have your edits.",
        );
      }

      return allSaved;
    } finally {
      setSavingAll(false);
    }
  };

  const discardAll = () => {
    populate(loadedWidgetDataRef.current);
    setHasQuickActionError(false);
    setHasQuickActionChanges(false);
    setQuickLinkRowErrors([]);
    formik.setErrors({});
    formik.setTouched({});
    personaRef.current?.discard();
    toneRef.current?.discard();
  };

  useEffect(() => {
    if (storeId == null) return;
    let active = true;
    (async () => {
      const result = await dispatch(FetchWidgetCustomization(storeId));
      if (!active) return;
      if (FetchWidgetCustomization.fulfilled.match(result)) {
        populate(result.payload as WidgetCustomizationDataResponse | null);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, storeId]);

  // Revoke any outstanding object URLs on unmount.
  useEffect(
    () => () => {
      revokeLogoObjectUrl();
    },
    [],
  );

  const themeVars = useMemo(() => {
    const primary = normalizeHex(themeColor) ?? DEFAULT_PRIMARY;
    const secondary = normalizeHex(secondaryColor) ?? DEFAULT_SECONDARY;
    const tertiary = normalizeHex(tertiaryColor) ?? DEFAULT_TERTIARY;
    return {
      "--cb-primary": primary,
      "--cb-primary-dark": darken(primary, 0.14),
      "--cb-shell": mix(primary, "#ffffff", 0.92),
      "--cb-icon-bg": mix(primary, "#ffffff", 0.8),
      "--cb-hover-bg": mix(primary, "#ffffff", 0.93),
      "--cb-header-text": getReadableText(primary),
      "--cb-secondary": secondary,
      "--cb-tertiary": tertiary,
    } as React.CSSProperties;
  }, [themeColor, secondaryColor, tertiaryColor]);

  /** Drops one key out of `fieldErrors` — used to clear a stale server/local
   *  rejection the moment the user edits the field it was attached to. */
  const clearFieldError = (key: string) => {
    if (!(key in formik.errors)) return;
    const next = { ...formik.errors };
    delete next[key as keyof typeof next];
    formik.setErrors(next);
  };

  const handleWelcomeChange = (value: string) => {
    setWelcomeMessage(value);
    formik.setFieldValue("welcome_message", value, false);
    clearFieldError("welcome_message");
  };

  const handleGreetingChange = (value: string) => {
    setGreetingMessage(value);
    formik.setFieldValue("greeting_message", value, false);
    clearFieldError("greeting_message");
  };

  const updateQuickLink = (index: number, patch: Partial<QuickLinkItem>) => {
    setQuickLinks((prev) => {
      const updated = prev.map((link, i) =>
        i === index ? { ...link, ...patch } : link,
      );
      const position = patch.priority ?? 0;
      return Number.isInteger(position) && position >= 1
        ? moveLink(updated, index, position)
        : updated;
    });
    const nextLink = { ...quickLinks[index], ...patch };
    formik.setFieldValue(
      `quick_links.${index}`,
      { name: nextLink.label, url: nextLink.url },
      false,
    );
    clearFieldError("quick_links");
    // Clear only the edited fields, keeping other field and row errors visible.
    setQuickLinkRowErrors((prev) => {
      if (!prev[index] || Object.keys(prev[index]).length === 0) return prev;
      const next = [...prev];
      next[index] = { ...prev[index] };
      for (const key of Object.keys(patch)) {
        delete next[index][
          key === "label" ? "name" : key === "active" ? "is_active" : key
        ];
      }
      return next;
    });
  };

  const addQuickLink = () => {
    setQuickLinks((prev) =>
      renumber([
        ...prev,
        { label: "", url: "", priority: prev.length + 1, active: true },
      ]),
    );
    formik.setFieldValue(
      "quick_links",
      [...quickLinks, { label: "", url: "" }].map((link) => ({
        name: link.label,
        url: link.url,
      })),
      false,
    );
  };

  const removeQuickLink = (index: number) => {
    setQuickLinks((prev) => renumber(prev.filter((_, i) => i !== index)));
    formik.setFieldValue(
      "quick_links",
      quickLinks
        .filter((_, i) => i !== index)
        .map((link) => ({ name: link.label, url: link.url })),
      false,
    );
    setQuickLinkRowErrors((prev) => prev.filter((_, i) => i !== index));
  };

  const normalizedQuickLinks = quickLinks
    .map((link, index) => ({
      ...link,
      label: link.label ?? "",
      url: link.url ?? "",
      priority:
        Number.isFinite(link.priority) && link.priority > 0
          ? link.priority
          : index + 1,
      active: typeof link.active === "boolean" ? link.active : true,
    }))
    .filter((link) => link.label.trim().length > 0);

  const previewQuickLinks = normalizedQuickLinks
    .filter((link) => link.active)
    .sort((a, b) => a.priority - b.priority);

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Invalid file", {
        description: "Please upload a valid image (PNG, JPG, SVG, WEBP).",
      });
      event.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image too large", {
        description: "Please upload an image smaller than 2MB.",
      });
      event.target.value = "";
      return;
    }

    revokeLogoObjectUrl();
    const objectUrl = URL.createObjectURL(file);
    logoObjectUrlRef.current = objectUrl;
    setLogoFile(file);
    setLogoUrl(objectUrl);
  };

  const removeLogo = () => {
    revokeLogoObjectUrl();
    setLogoFile(null);
    setLogoUrl(null);
  };

  const handleLauncherTextsChange = (texts: string[]) => {
    formik.setFieldValue("launcher_texts", texts, false);
    const error = textListError(texts, "button", LAUNCHER_TEXT_LIMITS.max);
    if (error) formik.setFieldError("launcher_texts", error);
    else clearFieldError("launcher_texts");
  };

  const handleThinkingTextsChange = (texts: string[]) => {
    formik.setFieldValue("thinking_texts", texts, false);
    const error = textListError(texts, "thinking", THINKING_TEXT_LIMITS.max);
    if (error) formik.setFieldError("thinking_texts", error);
    else clearFieldError("thinking_texts");
  };

  const previewProps = {
    launcherPosition,
    launcherDisplay,
    launcherMobileDisplay,
    launcherTexts: formik.values.launcher_texts,
    personaName,
    storeLabel,
    logoUrl: logoUrl || "/Store_Signal_AI.svg",
    welcomeMessage,
    greetingMessage,
    themeColor,
    secondaryColor,
    themeVars,
    actionButtons,
    quickLinks: previewQuickLinks,
    aiDisclaimer,
  };

  return (
    <>
      <div className="grid w-full grid-cols-1 gap-6 desktop:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-8">
          {/* IDENTITY */}
          <section className="flex flex-col gap-4">
            <SectionCard
              title="Identity"
              description="The name, logo and voice of your chatbot."
            >
              <CustomizationBranding
                part="logo"
                fieldErrors={fieldErrors}
                logoUrl={logoUrl}
                welcomeMessage={welcomeMessage}
                greetingMessage={greetingMessage}
                onWelcomeChange={handleWelcomeChange}
                onGreetingChange={handleGreetingChange}
                onLogoUpload={handleLogoUpload}
                onRemoveLogo={removeLogo}
              />

              <PersonaIdentity
                ref={personaRef}
                embedded
                onDirtyChange={setPersonaDirty}
                onNameChange={setPersonaName}
                onErrorChange={setPersonaError}
              />

              <CustomizationTheme
                embedded
                fieldErrors={fieldErrors}
                themeColor={themeColor}
                themeHexInput={themeHexInput}
                secondaryColor={secondaryColor}
                secondaryHexInput={secondaryHexInput}
                tertiaryColor={tertiaryColor}
                tertiaryHexInput={tertiaryHexInput}
                themeVars={themeVars}
                applyColor={applyColor}
                handleHexChange={handleHexChange}
              />
            </SectionCard>

            <BrandVoiceToneStyleEditor
              ref={toneRef}
              embedded
              onDirtyChange={setToneDirty}
            />
          </section>

          {/* APPEARANCE */}
          <section className="flex flex-col gap-4">
            <CustomizationLauncher
              fieldErrors={fieldErrors}
              position={launcherPosition}
              display={launcherDisplay}
              mobileDisplay={launcherMobileDisplay}
              texts={formik.values.launcher_texts}
              iconUrl={logoUrl}
              themeColor={themeColor}
              onPositionChange={(value) => {
                setLauncherPosition(value);
                clearFieldError("launcher_position");
              }}
              onDisplayChange={(value) => {
                setLauncherDisplay(value);
                clearFieldError("launcher_display");
              }}
              onMobileDisplayChange={(value) => {
                setLauncherMobileDisplay(value);
                clearFieldError("launcher_mobile_display");
              }}
              onTextsChange={handleLauncherTextsChange}
            />
            <CustomizationChatSuggestions
              enabled={chatSuggestionsEnabled}
              onChange={setChatSuggestionsEnabled}
              hesitationEnabled={hesitationEnabled}
              onHesitationChange={setHesitationEnabled}
              primaryColor={themeColor}
            />
            {isWooCommerce && (
              <CustomizationVisitorTracking
                enabled={trackingEnabled}
                onChange={setTrackingEnabled}
                storeUrl={store?.url}
              />
            )}
          </section>

          {/* CONVERSATION */}
          <section className="flex flex-col gap-4">
            <CustomizationBranding
              part="greeting"
              fieldErrors={fieldErrors}
              logoUrl={logoUrl}
              welcomeMessage={welcomeMessage}
              greetingMessage={greetingMessage}
              onWelcomeChange={handleWelcomeChange}
              onGreetingChange={handleGreetingChange}
              onLogoUpload={handleLogoUpload}
              onRemoveLogo={removeLogo}
            />
          </section>
        </div>

        {/* Docked beside the form from `lg`; below that it opens in a modal
            from the Preview button instead of sitting at the bottom of the
            page. */}
        <div className="relative hidden desktop:block">
          <CustomizationLivePreview {...previewProps} />
        </div>
        <PreviewModalButton title="Widget preview">
          <CustomizationLivePreview {...previewProps} />
        </PreviewModalButton>
      </div>

      <div className="sticky bottom-0 z-20 mt-8 flex items-center justify-between gap-3 border-t border-border bg-background py-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {isDirty && (
            <>
              <span className="size-2 rounded-full bg-amber-500" />
              You have unsaved changes
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => void saveAll()}
            disabled={savingAll || !isDirty || hasError}
          >
            {savingAll ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <IconDeviceFloppy data-icon="inline-start" />
            )}
            {savingAll ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>

      <UnsavedChangesDialog
        isDirty={isDirty}
        isSaving={savingAll}
        onSave={saveAll}
      />
    </>
  );
}
