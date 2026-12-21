"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useFormik } from "formik";
import z from "zod";

import BrandVoiceTonePresetSelector from "@/components/custom/brand-voice-tone-preset-selector";
import BrandVoiceToneControls from "@/components/custom/brand-voice-tone-controls";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/custom/loading-state";
import { UnsavedChangesDialog } from "@/components/custom/unsaved-changes-dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  fetchTonePresets,
  fetchToneStyle,
  createToneStyle,
} from "@/redux/api-slice/brand-voice-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import type { SettingsSectionHandle } from "@/redux/api-slice/customization-slice";
import { formikErrorsFromZod, applyServerFieldErrors } from "@/lib/form-errors";
import { type ToneStylePayload } from "@/db/chat";

// Validation schema for the form using Zod
const validationSchema = z.object({
  preset: z.number().int(),
  warmth: z.coerce.number().min(0).max(100),
  formality: z.coerce.number().min(0).max(100),
  energy: z.coerce.number().min(0).max(100),
  playfulness: z.coerce.number().min(0).max(100),
  directness: z.coerce.number().min(0).max(100),
  answer_length: z.enum(["concise", "standard", "thorough"]),
  emoji_policy: z.enum(["none", "sparing", "moderate", "liberal", "free"]),
  exclamation_marks_policy: z.enum([
    "none",
    "sparing",
    "moderate",
    "liberal",
    "free",
  ]),
  regional_spelling: z.enum(["uk", "us", "auto"]),
  use_bullet_points: z.boolean(),
});

type BrandVoiceToneStyleEditorProps = {
  embedded?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
};

const BrandVoiceToneStyleEditor = forwardRef<
  SettingsSectionHandle,
  BrandVoiceToneStyleEditorProps
>(function BrandVoiceToneStyleEditor({ embedded = false, onDirtyChange }, ref) {
  const dispatch = useAppDispatch();
  const saveSucceededRef = useRef(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Fetch store code from Redux state
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );

  // Fetch Tone Presets state from Redux
  const { FetchTonePresetsData, FetchTonePresetsIsLoading } = useAppSelector(
    (state) => state.GetBrandVoiceReducer.FetchTonePresetsState,
  );
  // Fetch Tone & Style state from Redux
  const { FetchToneStyleData, FetchToneStyleIsLoading } = useAppSelector(
    (state) => state.GetBrandVoiceReducer.FetchToneStyleState,
  );
  const { CreateToneStyleIsLoading } = useAppSelector(
    (state) => state.GetBrandVoiceReducer.CreateToneStyleState,
  );

  console.log("presets", FetchTonePresetsData, FetchTonePresetsIsLoading);

  // Fetch tone presets and style data when the component mounts or store code changes
  useEffect(() => {
    if (storeCode) {
      dispatch(fetchTonePresets());
      dispatch(fetchToneStyle(storeCode));
    }
  }, [dispatch, storeCode]);

  // Initialize formik for form state management
  const formik = useFormik<ToneStylePayload>({
    enableReinitialize: true,
    initialValues: {
      preset: FetchToneStyleData?.preset ?? FetchTonePresetsData[0]?.id ?? 0,
      warmth:
        FetchToneStyleData?.warmth ?? FetchTonePresetsData[0]?.warmth ?? 50,
      formality:
        FetchToneStyleData?.formality ??
        FetchTonePresetsData[0]?.formality ??
        50,
      energy:
        FetchToneStyleData?.energy ?? FetchTonePresetsData[0]?.energy ?? 50,
      playfulness:
        FetchToneStyleData?.playfulness ??
        FetchTonePresetsData[0]?.playfulness ??
        50,
      directness:
        FetchToneStyleData?.directness ??
        FetchTonePresetsData[0]?.directness ??
        50,
      answer_length: FetchToneStyleData?.answer_length || "standard",
      emoji_policy: FetchToneStyleData?.emoji_policy || "sparing",
      exclamation_marks_policy:
        FetchToneStyleData?.exclamation_marks_policy || "sparing",
      regional_spelling: FetchToneStyleData?.regional_spelling || "auto",
      use_bullet_points: FetchToneStyleData?.use_bullet_points ?? true,
    },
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
      // Dispatch the createToneStyle action and handle the result
      const result = await dispatch(
        createToneStyle({ storeCode, payload: values }),
      );
      // If the action is fulfilled, reset the form with the new values
      if (createToneStyle.fulfilled.match(result)) {
        formik.resetForm({ values: result.payload as ToneStylePayload });
      }
      if (createToneStyle.rejected.match(result)) {
        applyServerFieldErrors(formik, result.payload);
      }

      saveSucceededRef.current = createToneStyle.fulfilled.match(result);
      return saveSucceededRef.current;
    },
  });

  useImperativeHandle(ref, () => ({
    validate: async () => {
      const errors = await formik.validateForm();
      const isValid = Object.keys(errors).length === 0;

      if (!isValid) {
        formik.setTouched({
          preset: true,
          warmth: true,
          formality: true,
          energy: true,
          playfulness: true,
          directness: true,
          answer_length: true,
          emoji_policy: true,
          exclamation_marks_policy: true,
          regional_spelling: true,
          use_bullet_points: true,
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
      FetchToneStyleIsLoading ||
      FetchTonePresetsIsLoading ||
      CreateToneStyleIsLoading,
  }));

  useEffect(() => {
    onDirtyChange?.(formik.dirty);
  }, [formik.dirty, onDirtyChange]);

  const customPresetId =
    FetchTonePresetsData.find(
      (preset) => preset.name.toLowerCase() === "custom",
    )?.id ?? null;

  // Update the active slider immediately in form state.
  const handleSliderChange = (key: keyof ToneStylePayload, value: number) => {
    formik.setFieldValue(key, value);

    if (customPresetId === null) return;
    const currentPreset = FetchTonePresetsData.find(
      (p) => p.id === formik.values.preset,
    );
    if (!currentPreset) return;

    const updatedValues = {
      ...formik.values,
      [key]: value,
    };

    // If the sliders no longer match the selected preset, mark the form as Custom.
    if (
      currentPreset.warmth !== Number(updatedValues.warmth) ||
      currentPreset.formality !== Number(updatedValues.formality) ||
      currentPreset.energy !== Number(updatedValues.energy) ||
      currentPreset.playfulness !== Number(updatedValues.playfulness) ||
      currentPreset.directness !== Number(updatedValues.directness)
    ) {
      if (formik.values.preset !== customPresetId) {
        formik.setFieldValue("preset", customPresetId, false);
      }
    }
  };

  // Handle preset selection and apply its values
  const handlePresetSelect = (presetId: number) => {
    const tonePreset = FetchTonePresetsData.find(
      (preset) => preset.id === presetId,
    );
    if (!tonePreset) return;

    formik.setValues({
      ...formik.values,
      preset: tonePreset.id,
      warmth: tonePreset.warmth,
      formality: tonePreset.formality,
      energy: tonePreset.energy,
      playfulness: tonePreset.playfulness,
      directness: tonePreset.directness,
    });
  };

  return (
    <div className="flex w-full flex-col gap-6">
      {FetchToneStyleIsLoading || FetchTonePresetsIsLoading ? (
        <LoadingState label="Loading Tone & Style…" />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!embedded) setConfirmOpen(true);
          }}
          className="grid grid-cols-1 gap-6"
        >
          <div className="flex flex-col gap-6">
            <BrandVoiceTonePresetSelector
              presets={FetchTonePresetsData}
              activePreset={formik.values.preset}
              onSelect={handlePresetSelect}
            />

            <BrandVoiceToneControls
              formik={formik}
              // bulletPointsDescription="Bullet points help organize longer answers."
              onSliderChange={handleSliderChange}
            />
            {/* Sticky action bar so Save stays at the bottom while scrolling. */}
            {!embedded && (
              <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-center border-t border-border bg-background/95 px-1 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:justify-end">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={
                    CreateToneStyleIsLoading || !formik.dirty || !formik.isValid
                  }
                >
                  {CreateToneStyleIsLoading ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <IconDeviceFloppy data-icon="inline-start" />
                  )}
                  {CreateToneStyleIsLoading ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            )}
          </div>
        </form>
      )}

      {!embedded && (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Save Changes?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to save these Tone &amp; Style changes?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => formik.submitForm()}>
                Confirm
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {!embedded && (
        <UnsavedChangesDialog
          isDirty={formik.dirty}
          isSaving={CreateToneStyleIsLoading}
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
});

export default BrandVoiceToneStyleEditor;
