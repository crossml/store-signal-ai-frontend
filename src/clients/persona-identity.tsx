"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useFormik } from "formik";
import z from "zod";
import { IconDeviceFloppy } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LoadingState } from "@/components/custom/loading-state";
import { UnsavedChangesDialog } from "@/components/custom/unsaved-changes-dialog";
import { Spinner } from "@/components/ui/spinner";

// import { PreviewModalButton } from "@/components/custom/preview-modal-button";
// import PersonaIdentityLivePreview from "@/components/custom/persona-identity-live-preview";
import {
  BrandVoiceProgressCard,
  type BrandVoiceStep,
} from "@/components/custom/brand-voice-progress-card";

import {
  fetchPersonaIdentity,
  createPersonaIdentity,
  type PersonaIdentityData,
} from "@/redux/api-slice/brand-voice-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import type { SettingsSectionHandle } from "@/redux/api-slice/customization-slice";
import { formikErrorsFromZod, applyServerFieldErrors } from "@/lib/form-errors";
import {
  AGENT_BACKSTORY_MAX_LENGTH,
  AGENT_EMAIL_SIGNATURE_MAX_LENGTH,
  AGENT_NAME_MIN_LENGTH,
  AGENT_ROLE_MIN_LENGTH,
  AGENT_NAME_MAX_LENGTH,
  AGENT_ROLE_MAX_LENGTH,
  SELF_REFERENCE_OPTIONS,
} from "@/lib/config";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

// Validation schema for the form using Zod
const validationSchema = z.object({
  // Mirrors the server's rules. Every check needs its own message: the one
  // given to z.string() is the fallback for any check without one. `abort`
  // keeps a blank field on its own message, and those checks run before
  // trim(), which would turn "   " into "".
  name: z
    .string("Agent name is required")
    .refine((value) => value === "" || value.trim() !== "", {
      error: "This field cannot contain only spaces.",
      abort: true,
    })
    .trim()
    .min(
      AGENT_NAME_MIN_LENGTH,
      `Agent name must be at least ${AGENT_NAME_MIN_LENGTH} characters.`,
    )
    .max(
      AGENT_NAME_MAX_LENGTH,
      `Agent name must not exceed ${AGENT_NAME_MAX_LENGTH} characters.`,
    )
    .regex(/^[\p{L} ]*$/u, "Agent name can contain only letters and spaces."),
  role_description: z
    .string("Role description is required")
    .trim()
    .min(
      AGENT_ROLE_MIN_LENGTH,
      `Role description must be at least ${AGENT_ROLE_MIN_LENGTH} characters.`,
    )
    .max(
      AGENT_ROLE_MAX_LENGTH,
      `Role description must not exceed ${AGENT_ROLE_MAX_LENGTH} characters.`,
    ),
  self_reference: z.enum(["i", "we"]).default("i"),
  email_signature: z
    .string()
    .max(
      AGENT_EMAIL_SIGNATURE_MAX_LENGTH,
      `Email sign-off must not exceed ${AGENT_EMAIL_SIGNATURE_MAX_LENGTH} characters.`,
    )
    .optional(),
  backstory: z
    .string()
    .max(
      AGENT_BACKSTORY_MAX_LENGTH,
      `Backstory must not exceed ${AGENT_BACKSTORY_MAX_LENGTH} characters.`,
    )
    .optional(),
});

const initialValues: PersonaIdentityData = {
  name: "",
  role_description: "",
  self_reference: "i",
  email_signature: "",
  backstory: "",
  created_at: "",
  updated_at: "",
};

/**
 * The form's fields in page order, under the headings they show. The
 * progress card lists the same headings as its steps, so both read them
 * from here instead of keeping two copies that can drift apart.
 */
const FIELD_LABEL = {
  name: "Name",
  role_description: "Role",
  self_reference: "Speaks as",
} as const satisfies Partial<Record<keyof PersonaIdentityData, string>>;

const PERSONA_STEPS = Object.keys(FIELD_LABEL) as (keyof typeof FIELD_LABEL)[];

/** The asterisk on a required field's label. */
function RequiredMark() {
  return (
    <span className="-ml-1 text-destructive" aria-hidden>
      *
    </span>
  );
}

/**
 * A field's description with its character count on the right, e.g.
 * "12/100". Give the field `aria-describedby={id}`.
 */
function DescriptionWithCount({
  id,
  length,
  max,
  children,
}: {
  id: string;
  length: number;
  max: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <FieldDescription>{children}</FieldDescription>
      <p
        id={id}
        className="shrink-0 text-xs text-muted-foreground tabular-nums"
      >
        {length}/{max}
      </p>
    </div>
  );
}

type PersonaIdentityProps = {
  embedded?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onNameChange?: (name: string) => void;
  onErrorChange?: (hasError: boolean) => void;
};

const PersonaIdentity = forwardRef<SettingsSectionHandle, PersonaIdentityProps>(
  function PersonaIdentity(
    { embedded = false, onDirtyChange, onNameChange, onErrorChange },
    ref,
  ) {
    const dispatch = useAppDispatch();
    const storeCode = useAppSelector(
      (state) => state.GetStoresReducer.selectedStore,
    );

    const { FetchPersonaIdentityData, FetchPersonaIdentityIsLoading } =
      useAppSelector(
        (state) => state.GetBrandVoiceReducer.FetchPersonaIdentityState,
      );
    const { CreatePersonaIdentityIsLoading } = useAppSelector(
      (state) => state.GetBrandVoiceReducer.CreatePersonaIdentityState,
    );

    const saveSucceededRef = useRef(false);

    useEffect(() => {
      if (storeCode) dispatch(fetchPersonaIdentity(storeCode));
    }, [dispatch, storeCode]);

    const formik = useFormik<PersonaIdentityData>({
      initialValues: { ...initialValues, ...FetchPersonaIdentityData },
      enableReinitialize: true,

      // Validation using Zod schema
      validate: (values) => {
        const result = validationSchema.safeParse(values);
        if (result.success) return {};
        return formikErrorsFromZod(result.error.issues);
      },

      // Handle form submission
      onSubmit: async (values) => {
        saveSucceededRef.current = false;

        // Guard against submitting without a store code
        if (!storeCode) return false;

        // Trim whitespace from string fields before sending to the API
        const payload = {
          ...values,
          name: values.name.trim(),
          role_description: values.role_description.trim(),
          email_signature: values.email_signature.trim(),
          backstory: values.backstory.trim(),
        };

        // Dispatch the createPersonaIdentity action and handle the result
        const result = await dispatch(
          createPersonaIdentity({ storeCode, payload }),
        );

        // If the action is fulfilled, reset the form with the new values
        if (createPersonaIdentity.fulfilled.match(result)) {
          formik.resetForm({ values: result.payload });
        }

        if (createPersonaIdentity.rejected.match(result)) {
          applyServerFieldErrors(formik, result.payload);
        }

        saveSucceededRef.current =
          createPersonaIdentity.fulfilled.match(result);

        return saveSucceededRef.current;
      },
    });

    useImperativeHandle(ref, () => ({
      validate: async () => {
        const errors = await formik.validateForm();
        const isValid = Object.keys(errors).length === 0;

        if (!isValid) {
          formik.setTouched({
            name: true,
            role_description: true,
            self_reference: true,
            email_signature: true,
            backstory: true,
          });
        }

        return isValid;
      },
      save: async () => {
        saveSucceededRef.current = false;

        try {
          await formik.submitForm();
          return saveSucceededRef.current;
        } catch {
          return false;
        }
      },
      discard: () => formik.resetForm(),
      isDirty: () => formik.dirty,
      isLoading: () =>
        FetchPersonaIdentityIsLoading || CreatePersonaIdentityIsLoading,
    }));

    useEffect(() => {
      onDirtyChange?.(formik.dirty);
    }, [formik.dirty, onDirtyChange]);

    useEffect(() => {
      onNameChange?.(formik.values.name ?? "");
    }, [formik.values.name, onNameChange]);

    // Follows what is saved, not what is typed: the fetch fills this data and a
    // successful save replaces it (see createPersonaIdentity.fulfilled), so a
    // step only turns done once the server has accepted it. A failed save
    // leaves it as it was.
    const live = validationSchema.safeParse(formik.values);
    const liveErrors = (
      live.success ? {} : formikErrorsFromZod(live.error.issues)
    ) as Record<string, string>;
    const limitMessage = (value: string | undefined, max: number) =>
      (value ?? "").length >= max
        ? `You've reached the ${max} characters limit.`
        : "";
    const nameError =
      liveErrors.name ||
      formik.errors.name ||
      limitMessage(formik.values.name, AGENT_NAME_MAX_LENGTH);
    const roleError =
      liveErrors.role_description ||
      formik.errors.role_description ||
      limitMessage(formik.values.role_description, AGENT_ROLE_MAX_LENGTH);

    const hasError = Boolean(
      liveErrors.name ||
      liveErrors.role_description ||
      formik.errors.name ||
      formik.errors.role_description,
    );

    useEffect(() => {
      onErrorChange?.(hasError);
    }, [hasError, onErrorChange]);

    const personaSteps: BrandVoiceStep[] = PERSONA_STEPS.map((field) => ({
      key: field,
      label: FIELD_LABEL[field],
      done: (FetchPersonaIdentityData[field] ?? "").trim() !== "",
    }));
    const personaComplete = personaSteps.every((step) => step.done);

    return (
      <div className="flex w-full flex-col gap-6">
        {FetchPersonaIdentityIsLoading ? (
          <LoadingState label="Loading persona…" />
        ) : (
          <form
            onSubmit={formik.handleSubmit}
            className={cn("grid grid-cols-1 gap-6", !embedded && "pb-20")}
          >
            <div className="flex flex-col gap-6">
              <section className="flex flex-col gap-6">
                <div className="flex flex-col gap-6">
                  <Field className="gap-2">
                    <FieldLabel htmlFor="agent-name">
                      {FIELD_LABEL.name}
                      <RequiredMark />
                    </FieldLabel>
                    <Input
                      id="agent-name"
                      aria-invalid={Boolean(
                        liveErrors.name || formik.errors.name,
                      )}
                      name="name"
                      value={formik.values.name ?? ""}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      placeholder="Ellie"
                      maxLength={AGENT_NAME_MAX_LENGTH}
                      aria-required
                      aria-describedby="agent-name-count"
                    />
                    <DescriptionWithCount
                      id="agent-name-count"
                      length={(formik.values.name ?? "").length}
                      max={AGENT_NAME_MAX_LENGTH}
                    >
                      A persona name feels like a teammate; your brand name
                      sounds like the company.
                    </DescriptionWithCount>
                    {nameError && (
                      <p className="text-xs text-destructive">{nameError}</p>
                    )}
                  </Field>

                  <Field className="gap-2">
                    <FieldLabel htmlFor="role-description">
                      {FIELD_LABEL.role_description}
                      <RequiredMark />
                    </FieldLabel>
                    <Textarea
                      id="role-description"
                      aria-invalid={Boolean(
                        liveErrors.role_description ||
                        formik.errors.role_description,
                      )}
                      name="role_description"
                      value={formik.values.role_description ?? ""}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                      }}
                      placeholder="A friendly product expert who knows our catalog inside out"
                      rows={1}
                      className="min-h-9"
                      maxLength={AGENT_ROLE_MAX_LENGTH}
                      aria-required
                      aria-describedby="role-description-count"
                    />
                    <DescriptionWithCount
                      id="role-description-count"
                      length={(formik.values.role_description ?? "").length}
                      max={AGENT_ROLE_MAX_LENGTH}
                    >
                      One sentence about the job. It shapes how helpful and how
                      pushy the assistant is.
                    </DescriptionWithCount>
                    {roleError && (
                      <p className="text-xs text-destructive">{roleError}</p>
                    )}
                  </Field>

                  <Field className="gap-2">
                    <FieldLabel id="speaks-as-label">
                      {FIELD_LABEL.self_reference}
                    </FieldLabel>
                    {/* Controlled, so Discard puts the selection back too. */}
                    <RadioGroup
                      value={formik.values.self_reference}
                      aria-labelledby="speaks-as-label"
                      className="grid w-full grid-cols-2 gap-3"
                      onValueChange={(value) =>
                        formik.setFieldValue("self_reference", value)
                      }
                    >
                      {SELF_REFERENCE_OPTIONS.map((option) => (
                        <FieldLabel
                          htmlFor={`${option.value}-reference`}
                          key={option.value}
                        >
                          <Field orientation="horizontal">
                            <RadioGroupItem
                              value={option.value}
                              id={`${option.value}-reference`}
                            />
                            <FieldContent>
                              <FieldTitle>{option.label}</FieldTitle>
                              <FieldDescription>
                                {option.description}
                              </FieldDescription>
                            </FieldContent>
                          </Field>
                        </FieldLabel>
                      ))}
                    </RadioGroup>
                    <FieldDescription>
                      Pick one and keep the backstory consistent with it.
                    </FieldDescription>
                  </Field>
                </div>
              </section>
            </div>
            {/* Docked beside the form from `desktop`; below that it opens in
              a modal from the Preview button in the save bar instead of
              sitting at the bottom of the page. */}
            {/* <div className="hidden desktop:mr-4 desktop:block">
            <PersonaIdentityLivePreview
              name={formik.values.name}
              roleDescription={formik.values.role_description}
              selfReference={formik.values.self_reference}
            />
          </div> */}
            {/* Flush with the bottom edge, so no content shows below it, and
              padded like the Tone & Style save bar so the buttons sit in
              its middle and above a phone's home indicator. */}
            {!embedded && (
              <div
                className={
                  embedded
                    ? "flex items-center gap-3 border-t border-border bg-background py-3"
                    : "fixed right-0 bottom-0 left-0 z-[5] flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[left] duration-200 ease-linear md:left-[var(--sidebar-gap-width,var(--sidebar-width-icon))] desktop:pr-8"
                }
              >
                {/* Left of the bar, and only below `desktop`, where the
                summary isn't docked beside the form. */}
                {/* <PreviewModalButton title="Persona summary" floating={false}>
              <PersonaIdentityLivePreview
                name={formik.values.name}
                roleDescription={formik.values.role_description}
                selfReference={formik.values.self_reference}
              />
            </PreviewModalButton> */}
                <Button
                  type="submit"
                  size="lg"
                  className="ml-auto"
                  // Off until something changed, and while anything is invalid
                  // (Name or Role empty included).
                  disabled={
                    CreatePersonaIdentityIsLoading ||
                    !formik.dirty ||
                    !formik.isValid
                  }
                >
                  {CreatePersonaIdentityIsLoading ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <IconDeviceFloppy data-icon="inline-start" />
                  )}
                  {CreatePersonaIdentityIsLoading
                    ? "Saving..."
                    : "Save changes"}
                </Button>
              </div>
            )}
          </form>
        )}

        {!embedded && (
          <UnsavedChangesDialog
            isDirty={formik.dirty}
            isSaving={CreatePersonaIdentityIsLoading}
            onSave={async () => {
              saveSucceededRef.current = false;
              try {
                await formik.submitForm();
                return saveSucceededRef.current;
              } catch {
                return false;
              }
            }}
          />
        )}
      </div>
    );
  },
);

export default PersonaIdentity;
