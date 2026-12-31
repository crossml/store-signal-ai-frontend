"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useFormik } from "formik";
import z from "zod";

import CustomizationAiInfo from "@/components/custom/customization-ai-info";
import CustomizationLivePreview from "@/components/custom/customization-live-preview";
import { PreviewModalButton } from "@/components/custom/preview-modal-button";
import type {
  ActionButton,
  QuickLinkItem,
} from "@/components/custom/customization-types";
import { LoadingState } from "@/components/custom/loading-state";
import { UnsavedChangesDialog } from "@/components/custom/unsaved-changes-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AI_DESCRIPTION_LIMITS, AI_TITLE_LIMITS } from "@/lib/config";
import { darken, getReadableText, mix, normalizeHex } from "@/lib/color";
import { richTextLength, trimRichText } from "@/lib/rich-text";
import { applyServerFieldErrors, formikErrorsFromZod } from "@/lib/form-errors";
import {
  FetchWidgetCustomization,
  UpdateWidgetCustomizationWithImage,
  type AiDisclaimer,
} from "@/redux/api-slice/customization-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  DEFAULT_PRIMARY,
  DEFAULT_SECONDARY,
  DEFAULT_TERTIARY,
  DEFAULT_WELCOME,
  DEFAULT_GREETING,
} from "@/lib/config";

type DisclaimerFormValues = {
  ai_disclaimer_title: string;
  ai_disclaimer_description: string;
};

const initialValues: DisclaimerFormValues = {
  ai_disclaimer_title: "",
  ai_disclaimer_description: "",
};

const validationSchema = z.object({
  ai_disclaimer_title: z
    .string()
    .trim()
    .min(
      AI_TITLE_LIMITS.min,
      `Title must be at least ${AI_TITLE_LIMITS.min} characters.`,
    )
    .max(
      AI_TITLE_LIMITS.max,
      `Title must be at most ${AI_TITLE_LIMITS.max} characters.`,
    ),
  ai_disclaimer_description: z.string().superRefine((html, ctx) => {
    const length = richTextLength(html);

    if (length < AI_DESCRIPTION_LIMITS.min) {
      ctx.addIssue({
        code: "custom",
        message: `Description must be at least ${AI_DESCRIPTION_LIMITS.min} characters.`,
      });
    } else if (length > AI_DESCRIPTION_LIMITS.max) {
      ctx.addIssue({
        code: "custom",
        message: `Description must be at most ${AI_DESCRIPTION_LIMITS.max} characters.`,
      });
    }
  }),
});

export default function AiDisclaimer() {
  const dispatch = useAppDispatch();

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const stores = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );
  const store = stores.find((item) => item.code === storeCode);
  const storeId = store ? Number(store.id) : null;

  const {
    FetchWidgetCustomizationIsLoading: isLoading,
    FetchWidgetCustomizationData: customization,
  } = useAppSelector(
    (state) => state.GetCustomizationReducer.FetchWidgetCustomizationState,
  );

  const [saving, setSaving] = useState(false);
  const [savedValues, setSavedValues] =
    useState<DisclaimerFormValues>(initialValues);

  const formik = useFormik<DisclaimerFormValues>({
    initialValues,
    enableReinitialize: true,
    validate: (values) => {
      const result = validationSchema.safeParse(values);
      return result.success ? {} : formikErrorsFromZod(result.error.issues);
    },
    onSubmit: async (values) => {
      if (storeId == null) return false;

      setSaving(true);
      formik.setErrors({});

      try {
        const payload = {
          store: storeId,
          ai_disclaimer_title: values.ai_disclaimer_title.trim(),
          ai_disclaimer_description: trimRichText(
            values.ai_disclaimer_description,
          ),
        };

        const result = await dispatch(
          UpdateWidgetCustomizationWithImage({
            storeId,
            payload,
            source: "ai_disclaimer",
          }),
        );

        if (UpdateWidgetCustomizationWithImage.fulfilled.match(result)) {
          const nextValues = {
            ai_disclaimer_title:
              result.payload?.ai_disclaimer_title ??
              payload.ai_disclaimer_title,
            ai_disclaimer_description:
              result.payload?.ai_disclaimer_description ??
              payload.ai_disclaimer_description,
          };

          setSavedValues(nextValues);
          formik.resetForm({ values: nextValues });
          return true;
        }

        applyServerFieldErrors(formik, result.payload);
        return false;
      } finally {
        setSaving(false);
      }
    },
  });

  useEffect(() => {
    if (storeId == null) {
      return;
    }

    let active = true;

    (async () => {
      const result = await dispatch(FetchWidgetCustomization(storeId));

      if (!active) return;

      if (FetchWidgetCustomization.fulfilled.match(result)) {
        const data = result.payload;
        const values = {
          ai_disclaimer_title: data?.ai_disclaimer_title ?? "",
          ai_disclaimer_description: data?.ai_disclaimer_description ?? "",
        };

        setSavedValues(values);
        formik.resetForm({ values });
      }
    })();

    return () => {
      active = false;
    };
    // Fetch again when the selected store changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, storeId]);

  // Preview is shown on the Messages view with the "Learn more" popup open,
  // then blocked so it can't be navigated.
  const previewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isLoading || storeId == null) return;

    const root = previewRef.current;
    if (!root) return;

    const findByText = (selector: string, text: string) =>
      Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
        (el) => el.textContent?.trim().toLowerCase() === text,
      );

    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        findByText("button", "messages")?.click();

        timers.push(
          window.setTimeout(() => {
            findByText("button, a", "learn more")?.click();
          }, 150),
        );
      }, 100),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [isLoading, storeId]);

  const disclaimer: AiDisclaimer | null =
    formik.values.ai_disclaimer_title || formik.values.ai_disclaimer_description
      ? {
          title: formik.values.ai_disclaimer_title,
          description: formik.values.ai_disclaimer_description,
        }
      : null;

  const themeColor =
    normalizeHex(customization?.primary_color ?? "") ?? DEFAULT_PRIMARY;
  const secondaryColor =
    normalizeHex(customization?.secondary_color ?? "") ?? DEFAULT_SECONDARY;
  const tertiaryColor =
    normalizeHex(customization?.tertiary_color ?? "") ?? DEFAULT_TERTIARY;

  const themeVars = useMemo(
    () =>
      ({
        "--cb-primary": themeColor,
        "--cb-primary-dark": darken(themeColor, 0.14),
        "--cb-shell": mix(themeColor, "#ffffff", 0.92),
        "--cb-icon-bg": mix(themeColor, "#ffffff", 0.8),
        "--cb-hover-bg": mix(themeColor, "#ffffff", 0.93),
        "--cb-header-text": getReadableText(themeColor),
        "--cb-secondary": secondaryColor,
        "--cb-tertiary": tertiaryColor,
      }) as CSSProperties,
    [themeColor, secondaryColor, tertiaryColor],
  );

  const actionButtons: ActionButton[] = (
    customization?.quick_actions ?? []
  ).map((action) => ({
    id: action.id,
    name: action.name,
    message: action.message,
  }));

  const quickLinks: QuickLinkItem[] = (customization?.quick_links ?? [])
    .map((link, index) => ({
      id: link.id,
      label: link.name ?? "",
      url: link.url ?? "",
      priority:
        Number.isFinite(link.priority) && link.priority > 0
          ? link.priority
          : index + 1,
      active: link.is_active ?? true,
    }))
    .filter((link) => link.active && link.label.trim().length > 0)
    .sort((a, b) => a.priority - b.priority);

  const previewProps = {
    storeLabel: store?.name ?? "Selected store",
    logoUrl: customization?.logo?.trim() ? customization.logo : null,
    welcomeMessage: customization?.welcome_message || DEFAULT_WELCOME,
    infoText:
      "Preview the About this AI Chatbot popup shoppers see when they click Learn more. Click Save Changes to publish your title and description.",
    greetingMessage: customization?.greeting_message?.trim()
      ? customization.greeting_message
      : DEFAULT_GREETING,
    themeColor,
    secondaryColor,
    themeVars,
    actionButtons,
    quickLinks,
    aiDisclaimer: disclaimer,
  };

  const handleDisclaimerChange = (value: AiDisclaimer | null) => {
    formik.setValues(
      {
        ai_disclaimer_title: value?.title ?? "",
        ai_disclaimer_description: value?.description ?? "",
      },
      false,
    );

    const nextErrors = { ...formik.errors };

    if (value?.title !== formik.values.ai_disclaimer_title) {
      delete nextErrors.ai_disclaimer_title;
    }

    if (value?.description !== formik.values.ai_disclaimer_description) {
      delete nextErrors.ai_disclaimer_description;
    }

    formik.setErrors(nextErrors);
  };

  const liveValidation = validationSchema.safeParse(formik.values);
  const fieldErrors = {
    ...formik.errors,
    ...(liveValidation.success
      ? {}
      : formikErrorsFromZod(liveValidation.error.issues)),
  } as Record<string, string>;

  const isDirty = JSON.stringify(formik.values) !== JSON.stringify(savedValues);

  const hasError = Boolean(
    fieldErrors.ai_disclaimer_title || fieldErrors.ai_disclaimer_description,
  );

  if (storeId == null) {
    return <LoadingState label="Select a store to manage its AI Disclaimer." />;
  }
  if (isLoading) {
    return <LoadingState label="Loading AI Disclaimer…" />;
  }

  return (
    <div className="grid w-full flex-1 grid-cols-1 gap-6 desktop:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-w-0 flex-col gap-6">
        <CustomizationAiInfo
          value={disclaimer}
          onChange={handleDisclaimerChange}
          fieldErrors={fieldErrors}
        />

        <UnsavedChangesDialog
          isDirty={isDirty}
          isSaving={saving}
          onSave={async () => (await formik.submitForm()) === true}
        />
      </div>

      <div className="hidden desktop:sticky desktop:top-6 desktop:block desktop:self-start">
        <div ref={previewRef} className="[&_button]:pointer-events-none">
          <CustomizationLivePreview {...previewProps} />
        </div>
      </div>
      <PreviewModalButton title="AI disclaimer preview" className="bottom-24">
        <div className="[&_button]:pointer-events-none">
          <CustomizationLivePreview {...previewProps} initialAiInfoOpen />
        </div>
      </PreviewModalButton>

      <div className="mt-auto desktop:col-span-2 flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          {isDirty ? (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-2 rounded-full bg-yellow-500" />
              You have unsaved changes
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">
              All changes saved
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            size="lg"
            onClick={() => formik.handleSubmit()}
            disabled={saving || !isDirty || hasError}
          >
            {saving ? <Spinner data-icon="inline-start" /> : null}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
