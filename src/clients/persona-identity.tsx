"use client";

import { useEffect } from "react";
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

import { PreviewModalButton } from "@/components/custom/preview-modal-button";
import PersonaIdentityLivePreview from "@/components/custom/persona-identity-live-preview";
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
import { formikErrorsFromZod, applyServerFieldErrors } from "@/lib/form-errors";
import {
  AGENT_BACKSTORY_MAX_LENGTH,
  AGENT_EMAIL_SIGNATURE_MAX_LENGTH,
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
    .min(1, { error: "Agent name is required", abort: true })
    .refine((value) => value.trim() !== "", {
      error: "This field cannot contain only spaces.",
      abort: true,
    })
    .trim()
    .max(
      AGENT_NAME_MAX_LENGTH,
      `Agent name must not exceed ${AGENT_NAME_MAX_LENGTH} characters.`,
    )
    .regex(/^[\p{L} ]+$/u, "Agent name can contain only letters and spaces."),
  role_description: z
    .string("Role description is required")
    .trim()
    .min(1, "Role description is required")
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
  backstory: "Backstory",
  email_signature: "Email sign-off",
} as const satisfies Partial<Record<keyof PersonaIdentityData, string>>;

const PERSONA_STEPS = Object.keys(FIELD_LABEL) as (keyof typeof FIELD_LABEL)[];

/** The fields typed into, which are the ones that can show an error. */
type TextField = Exclude<keyof typeof FIELD_LABEL, "self_reference">;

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
 * "12/100". Typing stops at the limit; the count turns red there so the stop
 * doesn't look like the field froze. Give the field `aria-describedby={id}`.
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
        className={cn(
          "shrink-0 text-xs text-muted-foreground tabular-nums",
          length >= max && "text-destructive",
        )}
      >
        {length}/{max}
      </p>
    </div>
  );
}

export default function PersonaIdentity() {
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
      // Guard against submitting without a store code
      if (!storeCode) return;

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
      return createPersonaIdentity.fulfilled.match(result);
    },
  });

  // Follows what is saved, not what is typed: the fetch fills this data and a
  // successful save replaces it (see createPersonaIdentity.fulfilled), so a
  // step only turns done once the server has accepted it. A failed save
  // leaves it as it was.
  const personaSteps: BrandVoiceStep[] = PERSONA_STEPS.map((field) => ({
    key: field,
    label: FIELD_LABEL[field],
    done: (FetchPersonaIdentityData[field] ?? "").trim() !== "",
  }));
  const personaComplete = personaSteps.every((step) => step.done);

  // Save waits for a change, and stays off while anything is invalid, which
  // includes Name or Role being empty.
  const canSave =
    formik.dirty && formik.isValid && !CreatePersonaIdentityIsLoading;

  // With Save disabled the reason has to be on screen, not wait for a blur:
  // a field's error shows once it is left or edited. A saved value that
  // breaks a rule (one a looser rule let in) shows as soon as something
  // else is edited, since that is when it starts blocking Save.
  const errorFor = (field: TextField) => {
    const shown =
      formik.touched[field] ||
      formik.values[field] !== formik.initialValues[field] ||
      (formik.dirty && formik.initialValues[field] !== "");
    return shown ? formik.errors[field] : undefined;
  };

  return (
    <div className="flex w-full flex-col gap-6">
      {!FetchPersonaIdentityIsLoading && !personaComplete && (
        <div className="hidden md:block desktop:mr-4">
          <BrandVoiceProgressCard subject="Your persona" steps={personaSteps} />
        </div>
      )}
      {FetchPersonaIdentityIsLoading ? (
        <LoadingState label="Loading persona…" />
      ) : (
        <form
          onSubmit={formik.handleSubmit}
          className="grid grid-cols-1 gap-6 pb-20 desktop:grid-cols-[minmax(0,1fr)_400px] desktop:items-start"
        >
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader className="border-b bg-card">
                <CardTitle>Who is talking</CardTitle>
                <CardDescription>
                  Shoppers see this name and role in every conversation.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <Field className="gap-2">
                  <FieldLabel htmlFor="agent-name">
                    {FIELD_LABEL.name}
                    <RequiredMark />
                  </FieldLabel>
                  <Input
                    id="agent-name"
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
                    A persona name feels like a teammate; your brand name sounds
                    like the company.
                  </DescriptionWithCount>
                  {errorFor("name") && (
                    <p className="text-xs text-destructive">
                      {errorFor("name")}
                    </p>
                  )}
                </Field>

                <Field className="gap-2">
                  <FieldLabel htmlFor="role-description">
                    {FIELD_LABEL.role_description}
                    <RequiredMark />
                  </FieldLabel>
                  <Input
                    id="role-description"
                    name="role_description"
                    value={formik.values.role_description ?? ""}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="A friendly product expert who knows our catalog inside out"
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
                  {errorFor("role_description") && (
                    <p className="text-xs text-destructive">
                      {errorFor("role_description")}
                    </p>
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b bg-card">
                <CardTitle>Personality and sign-off</CardTitle>
                <CardDescription>
                  Background the assistant draws on, and how emails end.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <Field className="gap-2">
                  <FieldLabel htmlFor="backstory">
                    {FIELD_LABEL.backstory}
                  </FieldLabel>
                  <Textarea
                    id="backstory"
                    name="backstory"
                    value={formik.values.backstory ?? ""}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="Ellie has helped thousands of shoppers pick the right product. Warm and knowledgeable, she gives honest recommendations without the hard sell."
                    rows={3}
                    className="min-h-18"
                    maxLength={AGENT_BACKSTORY_MAX_LENGTH}
                    aria-describedby="backstory-count"
                  />
                  <DescriptionWithCount
                    id="backstory-count"
                    length={(formik.values.backstory ?? "").length}
                    max={AGENT_BACKSTORY_MAX_LENGTH}
                  >
                    Optional. Write it in the same voice you picked above.
                  </DescriptionWithCount>
                  {errorFor("backstory") && (
                    <p className="text-xs text-destructive">
                      {errorFor("backstory")}
                    </p>
                  )}
                </Field>

                <Field className="gap-2">
                  <FieldLabel htmlFor="email-signature">
                    {FIELD_LABEL.email_signature}
                  </FieldLabel>
                  {/* One line tall like the inputs, but still a textarea: a
                      sign-off can span lines, and an input would flatten a
                      saved one. It grows with what is typed. */}
                  <Textarea
                    id="email-signature"
                    name="email_signature"
                    value={formik.values.email_signature ?? ""}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="Warmly, Ellie — Care Team"
                    rows={1}
                    className="min-h-9"
                    maxLength={AGENT_EMAIL_SIGNATURE_MAX_LENGTH}
                    aria-describedby="email-signature-count"
                  />
                  <DescriptionWithCount
                    id="email-signature-count"
                    length={(formik.values.email_signature ?? "").length}
                    max={AGENT_EMAIL_SIGNATURE_MAX_LENGTH}
                  >
                    Added to email replies only. Chat and WhatsApp skip it.
                  </DescriptionWithCount>
                  {errorFor("email_signature") && (
                    <p className="text-xs text-destructive">
                      {errorFor("email_signature")}
                    </p>
                  )}
                </Field>
              </CardContent>
            </Card>
          </div>
          {/* Docked beside the form from `desktop`; below that it opens in
              a modal from the Preview button in the save bar instead of
              sitting at the bottom of the page. */}
          <div className="hidden desktop:mr-4 desktop:block">
            <PersonaIdentityLivePreview
              name={formik.values.name}
              roleDescription={formik.values.role_description}
              selfReference={formik.values.self_reference}
            />
          </div>

          {/* Flush with the bottom edge, so no content shows below it, and
              padded like the Tone & Style save bar so the buttons sit in
              its middle and above a phone's home indicator. */}
          <div className="fixed right-0 bottom-0 left-0 z-[5] flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[left] duration-200 ease-linear md:left-[var(--sidebar-gap-width,var(--sidebar-width-icon))] desktop:pr-8">
            {/* Left of the bar, and only below `desktop`, where the
                summary isn't docked beside the form. */}
            <PreviewModalButton title="Persona summary" floating={false}>
              <PersonaIdentityLivePreview
                name={formik.values.name}
                roleDescription={formik.values.role_description}
                selfReference={formik.values.self_reference}
              />
            </PreviewModalButton>
            <Button
              type="submit"
              size="lg"
              className="ml-auto"
              disabled={!canSave}
            >
              {CreatePersonaIdentityIsLoading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <IconDeviceFloppy data-icon="inline-start" />
              )}
              {CreatePersonaIdentityIsLoading ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      )}

      <UnsavedChangesDialog
        isDirty={formik.dirty}
        isSaving={CreatePersonaIdentityIsLoading}
        onSave={async () => (await formik.submitForm()) === true}
      />
    </div>
  );
}
